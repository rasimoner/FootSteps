import * as THREE from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { ACTIONS, footClearance } from '../match3d/newview/actions.js';

const { falls } = SIM_VIEW_DATA, { smoothstep } = THREE.MathUtils;
// What of him can come to lie on the grass, and how thick he is there.
const RESTS_ON = { LeftLeg: 0, RightLeg: 0, LeftHand: 0, RightHand: 0, LeftForeArm: 0, RightForeArm: 0, Hips: falls.hipsMetres, Spine2: 0 };
const GOES_DOWN = ['knee', 'fall'];
const place = new THREE.Vector3();

/* A man who has lost his balance altogether: `unsteady` says how badly and which way it took him. He goes down that way
   once, however he may turn meanwhile. */
export function fallAnimation(actor, { unsteady, heading }) {
  if (!GOES_DOWN.includes(unsteady?.kind)) return null;
  const { kind, sinceTick, x, y } = unsteady;
  if (actor.sceneFall?.since !== sinceTick || actor.sceneFall.kind !== kind) actor.sceneFall = { since: sinceTick, kind, name: fallName(kind, bearing({ x, y }, heading)) };
  return { act: { name: actor.sceneFall.name, t0: sinceTick * MATCH_SIM_DATA.clock.stepSeconds } };
}

// Where that is from the way he looks: 0 ahead of him, positive to his left.
function bearing({ x, y }, heading) {
  const way = Math.atan2(x, y) - heading;
  return Math.atan2(Math.sin(way), Math.cos(way));
}

function fallName(kind, way) {
  if (kind === 'knee') return way > 0 ? 'kneelLeft' : 'kneel';
  if (Math.abs(way) < falls.aheadRadians) return 'fallForward';
  if (Math.abs(way) > Math.PI - falls.behindRadians) return 'fallBack';
  return way > 0 ? 'slideFallOpposite' : 'slideFall';
}

// Whatever part of him is the lowest lies on the grass, and nothing of him in it.
export function settleFall(actor, time) {
  const tilt = falls.tilts[actor.act?.name];
  if (!tilt) { actor.sceneFallen = null; return; }
  const { model, bones, heading, act } = actor;
  if (actor.sceneFallen?.time !== act.t0) actor.sceneFallen = { time: act.t0, heading };
  const progress = (time - act.t0) / ACTIONS[act.name].dur, weight = phaseWeight(progress, falls.restWeight);
  layDown(actor, { tilt, weight, tilted: phaseWeight(progress, falls.tiltTiming) });
  model.updateMatrixWorld(true);
  const lowest = lowestOf(bones);
  model.position.y += Math.max((falls.groundClearance - lowest) * weight, -lowest);
}

export const lowestOf = bones => Math.min(footClearance(bones), ...Object.entries(RESTS_ON).map(([name, thick]) => bones[name].getWorldPosition(place).y - thick));

function layDown({ heading, model, sceneFallen }, { tilt: [forward, side], weight, tilted }) {
  model.rotation.reorder('YXZ');
  const turned = sceneFallen.heading - heading, yaw = heading + Math.atan2(Math.sin(turned), Math.cos(turned)) * weight;
  model.rotation.set(forward * tilted, yaw, model.rotation.z * (1 - weight) + side * tilted, 'YXZ');
}

function phaseWeight(progress, [start, full, release, end]) {
  return smoothstep(progress, start, full) * (1 - smoothstep(progress, release, end));
}
