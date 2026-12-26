import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { poseDribbleTouch, poseTakingTouch } from './scene-dribble-feet.js';
import { claimBoot } from './scene-boot-claims.js';
import { bodyFromWorld, keepOffGrass, standOnGrass } from './scene-boot.js';

const settings = SIM_VIEW_DATA.standingPoke, pose = SIM_VIEW_DATA.pose;
const toe = new THREE.Vector3();

// `dribbles` says that the poke has won him the ball: his boot goes on with it while the other one still stands.
export function poseStandingPokeFeet(runtime, actor, { sample, frame, dribbles }) {
  const elapsed = frame.physicsTime - actor.act.t0;
  if (elapsed < settings.plantStart) return;
  plantSupportBoot(runtime, actor, elapsed);
  const hit = frame.contacts.findLast(event => event.type === 'tackle' && event.kind === 'standing' && event.fromId === sample.id
    && event.contact === 'ball' && event.time <= frame.physicsTime);
  if (dribbles) poseDribbleTouch(actor, frame.ball);
  else if (hit) alignContactBoot(runtime, actor, { hit, time: frame.physicsTime });
  else if (frame.ball.touch?.playerId === sample.id) pokeAtBall(actor, frame);
  for (const side of ['Left', 'Right']) keepOffGrass(actor, side);
}

function plantSupportBoot(runtime, actor, elapsed) {
  actor.bones.LeftToeBase.getWorldPosition(toe);
  if (actor.scenePokePlant?.time !== actor.act.t0) actor.scenePokePlant = { time: actor.act.t0, point: spotToStand(actor, actor.sceneBoots?.Left) };
  const { point } = actor.scenePokePlant, weight = 1 - THREE.MathUtils.smoothstep(elapsed, settings.releaseStart, settings.releaseEnd);
  actor.scenePokePlant.weight = point ? weight : 0;
  if (point) claimBoot(actor, 'Left', standOnGrass(actor, { side: 'Left', spot: point, weight }));
}

/* The boot stays where it stands, or comes down where the last picture had it; one that is just crossing over the other
   comes down where the recorded poke has it, and one far off where he still reaches it a moment later. Nowhere when it stands
   farther off than that: then he takes a step of his run with it. */
function spotToStand(actor, last) {
  const stays = last && (actor.scenePlants.Left || bodyFromWorld(actor, last).x > settings.ownSideMetres), later = actor.pos.clone().addScaledVector(actor.vel, settings.standSeconds).setY(0);
  const way = (stays ? last : toe).clone().setY(0).sub(later);
  if (actor.scenePlants.Left && way.length() > settings.farthestMetres) return null;
  return way.clampLength(0, settings.farthestMetres).add(later);
}

// Until the contact the boot goes out to where he thinks the ball will be.
function pokeAtBall(actor, { ball: { touch }, physicsTime }) {
  actor.sceneTaking = { side: 'Right' };
  poseTakingTouch(actor, touch, physicsTime);
}

function alignContactBoot(runtime, actor, {hit,time}) {
  if (!hit.toPos) return;
  const elapsed = time - hit.time;
  if (elapsed >= settings.touchFadeSeconds) return;
  const target = new THREE.Vector3(hit.toPos.x, pose.plantHeight, hit.toPos.y);
  if (target.distanceTo(actor.pos) > pose.maximumFootReachMetres) return;
  const weight = 1 - elapsed / settings.touchFadeSeconds;
  claimBoot(actor, 'Right', weight);
  runtime.footIK(actor, 'Right', target, weight);
}
