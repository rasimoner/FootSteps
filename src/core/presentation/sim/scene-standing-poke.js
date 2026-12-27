import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { poseDribbleTouch, poseTakingTouch } from './scene-dribble-feet.js';
import { claimBoot } from './scene-boot-claims.js';
import { bodyFromWorld, keepOffGrass, standOnGrass } from './scene-boot.js';

const settings = SIM_VIEW_DATA.standingPoke, pose = SIM_VIEW_DATA.pose;
const toe = new THREE.Vector3();
const POKING = { standingPoke: 'Right', standingPokeLeft: 'Left' }, otherSide = { Left: 'Right', Right: 'Left' }, sideSign = { Left: 1, Right: -1 };

export const isPoking = ({ act }) => !!POKING[act?.name];
export const isOnOneLeg = actor => isPoking(actor) && actor.scenePokePlant?.time === actor.act.t0 && actor.scenePokePlant.weight > 0;

// He pokes at the ball with the foot that is on its side, and ends with the one he has begun with.
export function pokeWith(actor, time, aim) {
  const goesOn = Math.abs((actor.scenePoke?.time ?? -Infinity) - time) < MATCH_SIM_DATA.clock.stepSeconds;
  if (!goesOn) actor.scenePoke = { time, name: aim && bodyFromWorld(actor, new THREE.Vector3(aim.x, 0, aim.y)).x > 0 ? 'standingPokeLeft' : 'standingPoke' };
  return actor.scenePoke.name;
}

/* `dribbles` says that the poke has won him the ball: his boot goes on with it while the other one still stands. That one
   stands as soon as his boot goes out to the ball. */
export function poseStandingPokeFeet(runtime, actor, { sample, frame, dribbles }) {
  const elapsed = frame.physicsTime - actor.act.t0, side = POKING[actor.act.name], reaches = frame.ball.touch?.playerId === sample.id;
  if (elapsed < settings.plantStart && !reaches) return;
  plantSupportBoot(actor, otherSide[side], { elapsed, seconds: settings.standSeconds + (reaches ? frame.ball.touch.time - frame.physicsTime : 0) });
  const hit = frame.contacts.findLast(event => event.type === 'tackle' && event.kind === 'standing' && event.fromId === sample.id
    && event.contact === 'ball' && event.time <= frame.physicsTime);
  if (dribbles) poseDribbleTouch(actor, frame.ball);
  else if (hit) alignContactBoot(runtime, actor, { hit, side, time: frame.physicsTime });
  else if (reaches) pokeAtBall(actor, side, frame);
  for (const boot of ['Left', 'Right']) keepOffGrass(actor, boot);
}

function plantSupportBoot(actor, side, { elapsed, seconds }) {
  actor.bones[`${side}ToeBase`].getWorldPosition(toe);
  if (actor.scenePokePlant?.time !== actor.act.t0) actor.scenePokePlant = { side, time: actor.act.t0, point: spotToStand(actor, side, seconds) };
  const { point } = actor.scenePokePlant, weight = 1 - THREE.MathUtils.smoothstep(elapsed, settings.releaseStart, settings.releaseEnd);
  actor.scenePokePlant.weight = point ? weight : 0;
  if (point) claimBoot(actor, side, standOnGrass(actor, { side, spot: point, weight }));
}

/* The boot stays where it stands, or comes down where the last picture had it; one that is just crossing over the other
   comes down where the recorded poke has it, and one far off where he still reaches it a moment later. Nowhere when it stands
   farther off than that: then he takes a step of his run with it. */
function spotToStand(actor, side, seconds) {
  const last = actor.sceneBoots?.[side], stands = actor.scenePlants[side], stays = last && (stands || bodyFromWorld(actor, last).x * sideSign[side] > settings.ownSideMetres), later = actor.pos.clone().addScaledVector(actor.vel, seconds).setY(0);
  const way = (stays ? last : toe).clone().setY(0).sub(later);
  if (stands && seconds <= settings.standSeconds && way.length() > settings.farthestMetres) return null;
  return way.clampLength(0, settings.farthestMetres).add(later);
}

// Until the contact the boot goes out to where he thinks the ball will be.
function pokeAtBall(actor, side, { ball: { touch }, physicsTime }) {
  actor.sceneTaking = { side };
  poseTakingTouch(actor, touch, physicsTime);
}

function alignContactBoot(runtime, actor, { hit, side, time }) {
  if (!hit.toPos) return;
  const elapsed = time - hit.time;
  if (elapsed >= settings.touchFadeSeconds) return;
  const target = new THREE.Vector3(hit.toPos.x, pose.plantHeight, hit.toPos.y);
  if (target.distanceTo(actor.pos) > pose.maximumFootReachMetres) return;
  const weight = 1 - elapsed / settings.touchFadeSeconds;
  claimBoot(actor, side, weight);
  runtime.footIK(actor, side, target, weight);
}
