import * as THREE from 'three';
import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import { placeOf, refreshBody } from '../match3d/newview/body-matrices.js';
import { kneeWay, reachWithLeg, turnOf } from '../match3d/newview/leg-reach.js';
import { eased } from './keeper-save-timing.js';
import { gloveAt, putGlove } from './glove-on-ball.js';
import { simulationKeeperGrip } from './scene-grip.js';
import { keeperPuntHandTarget } from './scene-keeper-punt.js';
import { throwingShare } from './scene-keeper-throw.js';
import { noteTakeOff } from './keeper-take-off.js';
import { simulationWorldPoint } from './scene-frame.js';

const { gloves: settings, boot } = KEEPER_VIEW, SIDES = ['Left', 'Right'];

const vector = ({ x, y, z }) => new THREE.Vector3(x, y, z);

// Where the middle of the ball is when he meets it, or where his fingers end when it is out of his reach.
export const ballMetBy = ({ point, height }) => vector(simulationWorldPoint(point, height));

const isOneHanded = technique => technique === 'stretch' || technique === 'flinch';

/* Which of his hands he puts to it: both, but one when two do not get there, the upper one for a high ball. For the ball at his feet it is
   the boot on that side. */
function handsFor({ technique, side, forward, height }) {
  if (!isOneHanded(technique)) return SIDES;
  const near = side * forward > 0 ? 'Right' : 'Left';
  return [technique === 'stretch' && height > settings.highBallMetres ? otherOf(near) : near];
}

const otherOf = side => side === 'Left' ? 'Right' : 'Left', bootFor = ({ side, forward }) => side * forward > 0 ? 'Right' : 'Left';

// How much farther his hips have to go for his glove or his boot to get to the ball.
export function reachMissing(actor, attempt) {
  const missing = new THREE.Vector3(), ball = ballMetBy(attempt);
  if (attempt.technique === 'foot') return missingTo(actor, { joints: ['UpLeg', 'Leg', 'Foot'].map(part => bootFor(attempt) + part), target: bootTarget(attempt) });
  for (const side of handsFor(attempt)) missing.add(missingTo(actor, { joints: ['Arm', 'ForeArm', 'Hand'].map(part => side + part), target: gloveAt(actor, side, { ball, out: meetingSide(actor, side, attempt) }).wrist.sub(missing) }));
  return missing;
}

function missingTo(actor, { joints, target }) {
  const [root, middle, end] = joints.map(name => placeOf(actor.bones[name], new THREE.Vector3())), way = target.sub(root);
  const over = way.length() - (root.distanceTo(middle) + middle.distanceTo(end) - settings.marginMetres);
  return over > 0 ? way.setLength(over) : new THREE.Vector3();
}

/* On which side of the ball a glove is: behind it, between the ball and the goal, and both of them round it. */
function meetingSide(actor, side, { technique, forward }) {
  const { behind, beside } = settings.catch, back = new THREE.Vector3(-forward, 0, 0);
  if (!isOneHanded(technique)) return back.multiplyScalar(behind).addScaledVector(acrossOf(actor, side), beside);
  const inside = placeOf(actor.bones.Hips, new THREE.Vector3()).sub(placeOf(actor.bones[`${side}Arm`], new THREE.Vector3())).normalize();
  return back.multiplyScalar(settings.single.behind).addScaledVector(inside, settings.single.inside);
}

// From the middle of his chest to that shoulder.
function acrossOf({ bones }, side) {
  return placeOf(bones[`${side}Arm`], new THREE.Vector3()).sub(placeOf(bones[`${otherOf(side)}Arm`], new THREE.Vector3())).normalize();
}

/* His gloves, once his body and his feet are where they are going to be: at the ball at the very moment it is there, round it as long as
   he holds it, and away from it again when it has gone. */
export function poseKeeperGloves(runtime, actor, { sample, frame }) {
  const attempt = actor.sceneSaves.at(-1), holds = frame.ball.heldBy === sample.id;
  if (!attempt && !holds) return;
  refreshBody(actor);
  noteTakeOff(actor);
  if (holds) { holdBall(runtime, actor, { frame, attempt }); return; }
  if (attempt.technique === 'foot') { stopWithBoot(actor, attempt, frame.physicsTime); return; }
  const { target, weight } = reachFor(attempt, frame.physicsTime);
  for (const side of handsFor(attempt)) putGlove(runtime, actor, { side, ball: target, out: meetingSide(actor, side, attempt), weight });
  for (const side of SIDES) keepHandOffGrass(runtime, actor, side);
}

function keepHandOffGrass(runtime, actor, side) {
  const hand = placeOf(actor.bones[`${side}Hand`], new THREE.Vector3());
  if (hand.y < settings.groundMetres) runtime.handIK(actor, side, hand.setY(settings.groundMetres), 1);
}

// Up to the moment they meet and a little on with it, then his arms are his own again.
function reachFor(attempt, time) {
  const { begins, time: meets, forward, side, reached } = attempt, since = time - meets, target = ballMetBy(attempt);
  if (since <= 0) return { target, weight: eased((time - begins) / (meets - begins)) };
  const follow = eased(since / settings.followSeconds) * settings.followMetres * Number(reached);
  return { target: target.add(new THREE.Vector3(forward * follow, 0, side * follow)), weight: 1 - eased((since - settings.followSeconds) / settings.relaxSeconds) };
}

/* From where he took the ball he brings it to his chest and keeps it there, until he drops it for a punt or draws his arm back to throw. */
function holdBall(runtime, actor, { frame, attempt }) {
  const chest = simulationKeeperGrip(actor), punt = keeperPuntHandTarget(actor, frame), { weight, brought } = holdOn(attempt, frame.physicsTime);
  const ball = attempt ? ballMetBy(attempt).lerp(chest, brought) : chest;
  if (punt) ball.lerp(punt.point, punt.weight);
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(turnOf(actor.bones.Spine2, new THREE.Quaternion())).multiplyScalar(settings.hold.front);
  for (const side of SIDES) {
    const out = front.clone().addScaledVector(acrossOf(actor, side), settings.hold.beside);
    if (attempt) out.lerp(meetingSide(actor, side, attempt), 1 - brought);
    putGlove(runtime, actor, { side, ball, out, weight: weight * (1 - throwingShare(frame, actor.id)) });
  }
}

// How firmly his gloves have the ball, and how far he has brought it to his chest.
function holdOn(attempt, time) {
  if (!attempt) return { weight: 1, brought: 1 };
  const hasIt = attempt.time + (attempt.gathered ? KEEPER_VIEW.gather.handsSeconds : 0);
  return { weight: eased((time - attempt.begins) / (hasIt - attempt.begins)), brought: eased((time - hasIt) / settings.pullSeconds) };
}

const bootTarget = attempt => ballMetBy(attempt).add(new THREE.Vector3(-attempt.forward * boot.behindMetres, 0, 0));

function stopWithBoot(actor, attempt, time) {
  const { begins, time: meets } = attempt, since = time - meets, side = bootFor(attempt), toe = placeOf(actor.bones[`${side}ToeBase`], new THREE.Vector3());
  const weight = since <= 0 ? eased((time - begins) / (meets - begins)) : 1 - eased((since - boot.holdSeconds) / boot.relaxSeconds);
  reachWithLeg(actor, side, { toe: toe.lerp(bootTarget(attempt), weight), boot: turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion()), poleWant: kneeWay(actor, side) });
}
