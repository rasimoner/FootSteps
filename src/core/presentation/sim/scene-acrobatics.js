import * as THREE from 'three';
import AERIAL from '../../../data/aerial-play.json';
import ACROBATICS_VIEW from '../../../data/match-sim-acrobatics-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { ACROBATIC_MOMENTS, ACROBATIC_TILTS } from '../match3d/newview/acrobatic-actions.js';
import { footClearance } from '../match3d/newview/actions.js';
import { placeOf, refreshBody } from '../match3d/newview/body-matrices.js';
import { lowestOf } from './scene-falls.js';
import { layOver } from './scene-lay-over.js';
import { foreheadOf, turnForehead } from './scene-forehead.js';
import { simulationWorldPoint } from './scene-frame.js';
import { putBack, rememberBody } from './scene-tried-pose.js';

const { lerp, smoothstep } = THREE.MathUtils, { ball: { radius } } = MATCH_SIM_DATA, { kinds } = AERIAL.acrobatics;
const [, , OFF, STRIKES] = ACROBATIC_MOMENTS, [, , off, strikes, touches, , , kneels, up] = ACROBATIC_MOMENTS.keys();

/* A header with a dive and a volley lying in the air: from the moment the motor has him throw himself at the ball until he is on his feet again. A bicycle
   kick has a drawing of its own (scene-bicycle.js). */
export function followAcrobatics(actor, { sample, frame }) {
  const { leap } = sample, last = actor.sceneAcrobatics;
  if (ACROBATIC_TILTS[leap?.kind] && last?.leap.contactAt !== leap.contactAt) actor.sceneAcrobatics = beginAcrobatics(actor, { sample, frame });
  const cue = actor.sceneAcrobatics;
  if (!cue) return;
  cue.hit ??= frame.contacts.find(({ type, kind, fromId, time }) => type === 'aerialContact' && kind === cue.leap.kind && fromId === sample.id && Math.abs(time - cue.leap.contactAt) < ACROBATICS_VIEW.withinSeconds);
  if (frame.physicsTime > cue.times[up] + ACROBATICS_VIEW.afterSeconds || sample.celebration) actor.sceneAcrobatics = null;
}

function beginAcrobatics(actor, { sample: { leap, direction, position }, frame: { physicsTime } }) {
  // He goes over to the side where the goal is, and strikes with the leg that is on top then.
  const toGoal = { x: direction * MATCH_SIM_DATA.pitch.length / 2 - position.x, z: -position.z }, isGoalLeft = toGoal.x * Math.cos(actor.heading) - toGoal.z * Math.sin(actor.heading) > 0;
  return { leap, times: momentsOf(leap), since: actor.sceneSampled ? physicsTime : -Infinity, side: leap.kind === 'scissorVolley' && !isGoalLeft ? -1 : 1, toGoal: new THREE.Vector3(toGoal.x, 0, toGoal.z).normalize(), hit: null, reach: null };
}

function momentsOf({ kind, takeoffAt, contactAt, landsAt }) {
  const { readyBefore, lowestBefore, liesAfter, pushesShare, kneelsShare } = ACROBATICS_VIEW, { downSeconds } = kinds[kind];
  return [takeoffAt - readyBefore, takeoffAt - lowestBefore, takeoffAt, contactAt, landsAt, landsAt + liesAfter, contactAt + downSeconds * pushesShare, contactAt + downSeconds * kneelsShare, contactAt + downSeconds];
}

export function poseAcrobatics(actor, { physicsTime: time }) {
  const cue = actor.sceneAcrobatics;
  if (!cue) return;
  const weight = smoothstep(time, cue.since, cue.since + ACROBATICS_VIEW.enterSeconds) * (1 - smoothstep(time, cue.times[up], cue.times[up] + ACROBATICS_VIEW.afterSeconds)), { model } = actor;
  if (time >= cue.times[off]) cue.reach ??= reachForBall(actor, time);
  layOver(actor.bones, { ...actingOf(cue), moment: momentAt(cue, time), weight });
  reachOut(actor, cue, time);
  refreshBody(actor);
  if (cue.leap.kind === 'divingHeader') turnForehead(actor.bones, { way: cue.toGoal, share: headShare(cue, time) });
  model.position.y = lerp(model.position.y, heightAt(actor, cue, time), weight);
  refreshBody(actor);
}

const headShare = ({ times }, time) => smoothstep(time, times[off], times[strikes]) * (1 - smoothstep(time, times[strikes], times[strikes] + ACROBATICS_VIEW.headSeconds));

const actingOf = ({ leap: { kind }, side }) => ({ action: side < 0 ? `${kind}Left` : kind, tilts: ACROBATIC_TILTS[kind], moments: ACROBATIC_MOMENTS, side });

function momentAt({ times }, time) {
  const next = times.findIndex(at => time < at);
  if (next <= 0) return next === 0 ? 0 : 1;
  return lerp(ACROBATIC_MOMENTS[next - 1], ACROBATIC_MOMENTS[next], (time - times[next - 1]) / (times[next] - times[next - 1]));
}

// He goes for the ball in the air and lies where he has come down; only on his way up he is back over his boots.
function reachOut({ model, bones: { Hips } }, { reach, times }, time) {
  if (!reach) return;
  const share = smoothstep(time, times[off], times[strikes]) * (1 - smoothstep(time, times[kneels], times[up]));
  Hips.position.add(new THREE.Vector3(reach.x, 0, reach.z).applyQuaternion(model.quaternion.clone().invert()).multiplyScalar(share / model.scale.y));
}

/* On the grass whatever of him is lowest lies there; in the air he goes up to the ball and falls from it. */
function heightAt(actor, { times, reach }, time) {
  const { model, bones } = actor;
  if (time < times[off]) return model.position.y - footClearance(bones);
  const ground = model.position.y - lowestOf(bones);
  if (time >= times[touches]) return ground;
  const rises = (time - times[off]) / (times[strikes] - times[off]), falls = (time - times[strikes]) / (times[touches] - times[strikes]);
  return Math.max(ground, falls < 0 ? lerp(reach.tip, reach.y, 1 - (1 - rises) ** 2) : lerp(reach.y, ground, falls ** 2));
}

// How he has to lie in the air for his forehead or his boot to be at the ball, tried out on the body that is drawn.
function reachForBall(actor, time) {
  const { sceneAcrobatics: cue, model, bones, pos, vel } = actor, { leap, hit, toGoal } = cue, asPosed = rememberBody(actor);
  model.position.copy(pos).addScaledVector(vel, leap.contactAt - time).setY(0);
  layOver(bones, { ...actingOf(cue), moment: OFF, weight: 1 });
  refreshBody(actor);
  const tip = -footClearance(bones);
  layOver(bones, { ...actingOf(cue), moment: STRIKES, weight: 1 });
  refreshBody(actor);
  const { x, y, z } = simulationWorldPoint(hit?.fromPos ?? leap.place, hit?.height ?? leap.height), reach = new THREE.Vector3(x, y, z).sub(strikesWith(actor, cue)).addScaledVector(toGoal, -radius);
  putBack(actor, asPosed);
  // Whoever misses it goes through under the ball.
  return { x: reach.x, y: reach.y - (leap.isLost ? ACROBATICS_VIEW.missesByMetres : 0), z: reach.z, tip };
}

function strikesWith(actor, { leap: { kind }, side, toGoal }) {
  if (kind === 'divingHeader') { turnForehead(actor.bones, { way: toGoal, share: 1 }); return foreheadOf(actor); }
  const leg = side < 0 ? 'Left' : 'Right', ankle = placeOf(actor.bones[`${leg}Foot`], new THREE.Vector3()), toe = placeOf(actor.bones[`${leg}ToeBase`], new THREE.Vector3());
  return ankle.lerp(toe, 1 / 2).addScaledVector(toGoal, ACROBATICS_VIEW.bootBeforeInstep);
}
