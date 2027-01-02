import * as THREE from 'three';
import BODY_DATA from '../../../data/match-sim-bodies.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import BODY_VIEW from '../../../data/match-sim-bodies-view.json';
import { placeOf, refreshBody, refreshBone } from '../match3d/newview/body-matrices.js';
import { turnOf } from '../match3d/newview/leg-reach.js';
import { sizeOf } from '../match3d/newview/rig.js';

const { touch, torso, arms, step, room, staggers } = BODY_VIEW, { degToRad, smoothstep, clamp, inverseLerp } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0);
const FAINT = 0.01, sideSign = { Left: 1, Right: -1 };

/* What another body against his does to the way he stands. `push` is where he is shoved to, 1 being as hard as one staggers
   from; `brace` where he leans, on the one who gives way to him; `guard` how far his arm is out to keep an opponent off the
   ball. They come quickly and go slowly. */
export function feelBodies(actor, { sample, frame, seconds }) {
  const meets = isMet(sample.push, frame.physicsTime) || sample.motionMode === 'shield' || staggers[sample.unsteady?.kind] > 0 || !!runsShoulderToShoulderWith(sample, frame);
  if (!actor.sceneJostle && !meets) return;
  const jostle = actor.sceneJostle ?? { push: new THREE.Vector3(), brace: new THREE.Vector3(), towards: new THREE.Vector3(), guard: 0, guarded: null, guardedMetres: Infinity, leftShare: null };
  followFeeling(jostle, { ...contactOf(sample, frame), ...staggerOf(sample, frame), ...guardOf(sample, frame) }, seconds);
  followSide(jostle, actor, follow(seconds, touch.comesSeconds));
  actor.sceneJostle = meets || isTouched(jostle) ? jostle : null;
}

function followFeeling(jostle, wanted, seconds) {
  const share = grows => follow(seconds, grows ? touch.comesSeconds : touch.goesSeconds);
  for (const way of ['push', 'brace']) jostle[way].lerp(wanted[way], share(wanted[way].lengthSq() > jostle[way].lengthSq()));
  jostle.guard += (wanted.guard - jostle.guard) * share(wanted.guard > jostle.guard);
  jostle.towards.copy(wanted.towards ?? jostle.towards);
  jostle.guarded = wanted.guarded ?? jostle.guarded;
  jostle.guardedMetres = wanted.guardedMetres ?? jostle.guardedMetres;
}

// The other may go round him while they touch: then the one arm comes in as the other goes out, and none jumps.
function followSide(jostle, actor, share) {
  const isLeft = Number((jostle.guard > 0 ? jostle.guarded : jostle.towards).dot(leftOf(actor)) >= 0);
  jostle.leftShare = jostle.leftShare === null ? isLeft : jostle.leftShare + (isLeft - jostle.leftShare) * share;
}

const isMet = (push, time) => !!push && time - push.lastAt <= touch.lastSeconds;
const isTouched = ({ push, brace, guard }) => push.length() + brace.length() + guard > FAINT;

const follow = (seconds, time) => 1 - Math.exp(-Math.max(0, seconds) / time);

function contactOf(sample, frame) {
  const { position } = sample, push = isMet(sample.push, frame.physicsTime) ? sample.push : { x: 0, y: 0 };
  const other = frame.players.find(({ id }) => id === push.byId) ?? runsShoulderToShoulderWith(sample, frame);
  if (!other) return { push: new THREE.Vector3(), brace: new THREE.Vector3(), towards: null };
  const way = new THREE.Vector3(other.position.x - position.x, 0, other.position.z - position.z), near = 1 - smoothstep(way.length(), touch.nearMetres, touch.farMetres);
  const force = clamp(Math.hypot(push.x, push.y) / BODY_DATA.push.staggerSpeed, 0, 1), towards = way.normalize();
  return { push: new THREE.Vector3(push.x, 0, push.y).setLength(force * near), brace: towards.clone().multiplyScalar(near * (1 - force)), towards };
}

// The two lean on each other all the way they run together, also while neither gives way.
function runsShoulderToShoulderWith(sample, { ball, players }) {
  const isCarrier = sample.id === ball.ownerId;
  if (!isCarrier && sample.motionMode !== 'shoulderRun') return null;
  return players.find(({ id, motionMode }) => isCarrier ? motionMode === 'shoulderRun' : id === ball.ownerId);
}

/* Beaten to it shoulder to shoulder, or after a tackle at nothing, he staggers the way it took him until he has his balance
   back: the body goes there first and the boots come after it. */
function staggerOf({ unsteady }, { physicsTime }) {
  const most = staggers[unsteady?.kind], way = most > 0 && new THREE.Vector3(unsteady.x, 0, unsteady.y);
  if (!way || way.lengthSq() === 0) return {};
  const [since, until] = [unsteady.sinceTick, unsteady.untilTick].map(tick => tick * MATCH_SIM_DATA.clock.stepSeconds), left = clamp((until - physicsTime) / (until - since), 0, 1);
  return { push: way.setLength(most * smoothstep(left, 0, staggers.fadesShare)), towards: way.clone().negate().normalize() };
}

// Whoever shields the ball feels for the nearest opponent behind or beside him, and keeps him off with an outstretched arm.
function guardOf({ id, teamId, position, heading, motionMode }, { ball, players }) {
  if (motionMode !== 'shield' || ball.ownerId !== id) return { guard: 0, guarded: null };
  const { farMetres, nearMetres, frontCosine } = arms.guard, ahead = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
  const near = players.filter(other => other.teamId !== teamId).map(other => ({ other, way: new THREE.Vector3(other.position.x - position.x, 0, other.position.z - position.z) }))
    .filter(({ way }) => way.length() < farMetres && way.dot(ahead) < frontCosine * way.length()).toSorted((a, b) => a.way.length() - b.way.length())[0];
  return near ? { guard: 1 - smoothstep(near.way.length(), nearMetres, farMetres), guardedMetres: near.way.length(), guarded: near.way.normalize() } : { guard: 0, guarded: null };
}

/* The body above his hips. Shoved, it goes the way he is shoved before his boots do, with that shoulder back and the far arm
   out for his balance; the one who holds his place leans on the other with his shoulder. The arm between the two is bent. */
export function poseJostle(runtime, actor, { sample, frame }) {
  const jostle = actor.sceneJostle, touched = jostle && isTouched(jostle);
  if (touched) leanTorso(actor, jostle);
  for (const other of frame.players) if (other !== sample && isBeside(sample, other)) keepHeadOff(actor, runtime.players.find(({ id, offPitch }) => id === other.id && !offPitch));
  if (touched) reachWithArms(runtime, actor, jostle);
}

function leanTorso(actor, { push, brace, towards }) {
  const turn = towards.dot(leftOf(actor)) * (push.length() * torso.shovedTurnDegrees - brace.length() * torso.braceTurnDegrees);
  turnBone(actor.bones.Spine, leaning(push, torso.shovedDegrees).multiply(leaning(brace, torso.braceDegrees)).multiply(new THREE.Quaternion().setFromAxisAngle(backOf(actor), degToRad(turn))));
  turnBone(actor.bones.Head, leaning(push, -torso.headShare * torso.shovedDegrees).multiply(leaning(brace, -torso.headShare * torso.braceDegrees)));
  refreshBody(actor);
}

// He turns his shoulders about his own back: about the upright, one who runs bent forwards would swing away from the other.
const backOf = ({ bones }) => placeOf(bones.Neck, new THREE.Vector3()).sub(placeOf(bones.Spine, new THREE.Vector3())).normalize();

function reachWithArms(runtime, actor, { push, brace, guard, guarded, guardedMetres, leftShare }) {
  const shoved = push.length();
  for (const [side, near] of [['Left', leftShare], ['Right', 1 - leftShare]]) {
    if (guard > 0) reachOut(runtime, actor, { side, towards: guarded, metres: guardedMetres, share: guard * near });
    else moveHand(runtime, actor, { side, share: Math.max(shoved, brace.length()) * near, to: arms.between });
    moveHand(runtime, actor, { side, share: shoved * (1 - near), to: arms.balance });
  }
}

// Every man asks it of every other in every picture, so no root is taken.
const isBeside = ({ position: { x, z } }, { duel, position: other }) => (other.x - x) ** 2 + (other.z - z) ** 2 < room.nearMetres ** 2 && duel.state !== 'grounded';

/* Whatever has him bend forwards, a tackle or a run, his head does not go into the other man: his back stays that much
   straighter. The other one may lean as well, so it is his neck that counts and not where he stands. */
function keepHeadOff(actor, { pos, bones }) {
  const head = placeOf(actor.bones.Head, new THREE.Vector3()), short = room.headMetres - placeOf(bones.Neck, new THREE.Vector3()).setY(head.y).distanceTo(head);
  if (short <= 0) return;
  const out = new THREE.Vector3(actor.pos.x - pos.x, 0, actor.pos.z - pos.z).normalize();
  turnBone(actor.bones.Spine, leaning(out, THREE.MathUtils.radToDeg(Math.min(room.straightensRadians, short / (head.y - placeOf(actor.bones.Spine, new THREE.Vector3()).y)))));
  refreshBody(actor);
}

const leftOf = ({ heading }) => new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
const aheadOf = ({ heading }) => new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));

// Leaning that way, as a turn about the ground's own axis; `degrees` is how far for a whole push.
function leaning(way, degrees) {
  const length = way.length();
  return length > 0 ? new THREE.Quaternion().setFromAxisAngle(up.clone().cross(way).normalize(), degToRad(degrees * length)) : new THREE.Quaternion();
}

// Turns a bone about the world's axes, whatever it hangs on.
function turnBone(bone, turn) {
  const parent = turnOf(bone.parent, new THREE.Quaternion());
  bone.quaternion.premultiply(parent.clone().invert().multiply(turn).multiply(parent));
  refreshBone(bone);
}

function moveHand(runtime, actor, { side, share, to }) {
  if (share >= FAINT) runtime.handIK(actor, side, handAt(actor, side, to), share * to.share);
}

function handAt(actor, side, { out, ahead, down }) {
  const size = sizeOf(actor), hand = shoulderOf(actor, side).addScaledVector(leftOf(actor), sideSign[side] * out * size).addScaledVector(aheadOf(actor), ahead * size);
  return hand.setY(hand.y - down * size);
}

// His hand rests on the other one. The nearer that one is the less room there is between the two, and the more his arm is bent.
function reachOut(runtime, actor, { side, towards, metres, share }) {
  if (share < FAINT) return;
  const { reachMetres, bodyMetres, down, share: most } = arms.guard, size = sizeOf(actor), awayFromHim = hand => metres - hand.clone().sub(actor.pos).dot(towards);
  const bent = handAt(actor, side, arms.between), out = shoulderOf(actor, side).addScaledVector(towards, reachMetres * size), stretched = out.setY(out.y - down * size);
  runtime.handIK(actor, side, bent.lerp(stretched, clamp(inverseLerp(awayFromHim(bent), awayFromHim(stretched), bodyMetres), 0, 1)), share * most);
}

const shoulderOf = (actor, side) => placeOf(actor.bones[`${side}Arm`], new THREE.Vector3());

// He catches himself with quick steps out to the side he is shoved to.
export const catchingStep = ({ sceneJostle }) => sceneJostle ? sceneJostle.push.clone().multiplyScalar(step.metres) : new THREE.Vector3();
export const catchingHurry = ({ sceneJostle }) => sceneJostle ? sceneJostle.push.length() * step.hurry : 0;
