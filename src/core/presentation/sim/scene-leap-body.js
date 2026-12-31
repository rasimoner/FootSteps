import * as THREE from 'three';
import LEAP_VIEW from '../../../data/match-sim-leap-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { standBefore } from '../../sim/leap.js';
import { applyAction, footClearance } from '../match3d/newview/actions.js';
import { refreshBody } from '../match3d/newview/body-matrices.js';
import { LEAP_MOMENTS } from '../match3d/newview/leap-actions.js';
import { meetWithForehead } from './scene-forehead.js';
import { simulationWorldHeading, simulationWorldPoint } from './scene-frame.js';
import { putBack, rememberBody } from './scene-tried-pose.js';

const { meets, looksUpDegrees } = LEAP_VIEW, { lerp, smoothstep, clamp, degToRad } = THREE.MathUtils, { ball: { radius } } = MATCH_SIM_DATA;
const [, , OFF, BENT, STRIKES] = LEAP_MOMENTS, upright = new THREE.Quaternion(), standing = new THREE.Vector3(0, 1, 0);

/* His body for the leap that scene-leap.js follows: on the grass its lowest boot stands there, in the air it goes up and comes down as a thrown stone
   does. */
export function poseLeap(actor, { physicsTime: time }) {
  const cue = actor.sceneLeap;
  if (!cue) return;
  const weight = weightAt(cue, time);
  takePose(actor, { cue, moment: momentAt(cue, time), manner: mannerShare(cue, time), weight });
  refreshBody(actor);
  const { model } = actor, ground = model.position.y - footClearance(actor.bones), high = flightHeight(actor, { at: time, time });
  cue.hasLanded ||= time > cue.leap.apexAt && high <= ground;
  // As long as his legs still push the grass holds his boots.
  cue.isInAir = high != null && !cue.hasLanded && (cue.isInAir || high > ground);
  model.position.y = cue.isInAir ? Math.max(high, ground) : lerp(model.position.y, ground, weight);
  refreshBody(actor);
}

const weightAt = ({ since, times }, time) => smoothstep(time, since, since + LEAP_VIEW.enterSeconds) * (1 - smoothstep(time, times.at(-1) - LEAP_VIEW.leaveSeconds, times.at(-1)));
const mannerShare = ({ manner }, time) => manner?.name ? smoothstep(time, manner.since, manner.since + LEAP_VIEW.mannerSeconds) : 0;

function takePose({ bones }, { cue, moment, manner, weight }) {
  bones.Hips.quaternion.slerp(upright, weight);
  bones.Hips.position.lerp(standing, weight);
  applyAction(bones, cue.name, moment, weight);
  if (manner > 0) applyAction(bones, cue.manner.name, moment, weight * manner);
}

// How far he is, on the scale of the actions: he pushes off faster and faster and goes through the ball without stopping at it.
function momentAt({ times }, time) {
  const next = times.findIndex(at => time < at);
  if (next <= 0) return next === 0 ? 0 : 1;
  const share = (time - times[next - 1]) / (times[next] - times[next - 1]), from = LEAP_MOMENTS[next - 1], to = LEAP_MOMENTS[next];
  return lerp(from, to, unevened(paceOf(from, to)(share)));
}

function paceOf(from, to) {
  if (to === OFF || to === STRIKES) return share => share ** 2;
  return from === STRIKES || to === BENT ? share => 1 - (1 - share) ** 2 : share => share;
}

// An action comes to rest at each of its poses. This takes that out of it again.
const unevened = share => 0.5 - Math.sin(Math.asin(clamp(1 - 2 * share, -1, 1)) / 3);

// How high his body is `at` a moment over where it stands, as far as is known at the `time` of the picture; null while he is not in the air.
function flightHeight(actor, { at, time }) {
  const { sceneLeap: cue } = actor, { leap: { takeoffAt, apexAt, lift }, strike: { contactAt } } = cue;
  if (lift === 0 || time < takeoffAt) return null;
  if (cue.flight?.top == null) cue.flight = { ...cue.flight, ...measureFlight(actor, time) };
  const { tip, top, before, changedAt } = cue.flight, high = before == null || at >= contactAt ? top : lerp(before, top, smoothstep(at, changedAt, contactAt));
  return high - (high - tip) * ((at - apexAt) / (apexAt - takeoffAt)) ** 2;
}

/* How high he is as he leaves the ground, on the tips of his toes, and how high he has to get for his forehead to be at the ball: tried out on the body
   that is drawn, which is put back afterwards. */
function measureFlight(actor, time) {
  const { sceneLeap: cue, model, bones } = actor, { leap: { apexAt, takeoffAt }, strike: { contactAt } } = cue, asPosed = rememberBody(actor), { at, way, stand } = meetingWithBall(actor, time);
  model.position.copy(stand).setY(0);
  takePose(actor, { cue, moment: OFF, manner: 0, weight: 1 });
  refreshBody(actor);
  const tip = -footClearance(bones);
  takePose(actor, { cue, moment: STRIKES, manner: mannerShare(cue, contactAt), weight: 1 });
  refreshBody(actor);
  const needed = at.y - meetWithForehead(actor, { at, way, share: 1 }).y, shareAtBall = Math.max(LEAP_VIEW.leastShareAtBall, 1 - ((contactAt - apexAt) / (apexAt - takeoffAt)) ** 2);
  putBack(actor, asPosed);
  return { tip, top: tip + Math.max(LEAP_VIEW.leastRiseMetres, (needed - tip) / shareAtBall) };
}

// Where his forehead is as it meets the ball, which way it looks then, and where he stands or hangs over.
function meetingWithBall({ pos, vel, sceneLeap: cue }, time) {
  const { strike: { contactAt, place, height, facing, manner, byId } } = cue, yaw = simulationWorldHeading(facing);
  const pitch = degToRad(lerp(looksUpDegrees.goal, looksUpDegrees[manner] ?? looksUpDegrees.goal, mannerShare(cue, contactAt)));
  const way = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), { x, y, z } = simulationWorldPoint(place, height);
  return { way, at: new THREE.Vector3(x, y, z).addScaledVector(way, -radius), stand: byId ? pos.clone().addScaledVector(vel, contactAt - time) : meantStand(cue.leap) };
}

// Where he goes up for it from.
function meantStand({ place, face }) {
  const { x, z } = simulationWorldPoint(standBefore(place, face));
  return new THREE.Vector3(x, 0, z);
}

/* From a moment before it on his forehead goes to where the ball is met, seen from his body: at the ball it is right there. */
export function headTheBall(actor, { frame: { physicsTime: time }, seconds }) {
  const { sceneLeap: cue } = actor;
  if (!cue) return;
  const { contactAt } = cue.strike, wanted = cue.isBeaten ? 0 : smoothstep(time, contactAt - meets.beforeSeconds, contactAt) ** 2 * (1 - smoothstep(time, contactAt, contactAt + meets.afterSeconds));
  cue.share = cue.isBeaten ? Math.max(wanted, cue.share - meets.sharePerSecond * seconds) : wanted;
  if (cue.share === 0) return;
  const { at, stand, way } = meetingWithBall(actor, time), { model } = actor, high = flightHeight(actor, { at: contactAt, time }) ?? model.position.y;
  refreshBody(actor);
  const wantedAt = at.sub(stand.setY(high)).add(model.position), left = wantedAt.clone().sub(meetWithForehead(actor, { at: wantedAt, way, share: cue.share }));
  shiftHips(actor, left.clone().setY(0).clampLength(0, LEAP_VIEW.shiftMetres * cue.share));
  if (cue.isInAir) model.position.y += left.y * cue.share;
}

// What his back does not reach his hips go on to.
function shiftHips({ model, bones: { Hips } }, way) {
  Hips.position.add(way.applyQuaternion(model.quaternion.clone().invert()).divideScalar(model.scale.y));
}
