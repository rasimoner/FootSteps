import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import { boneOffset, sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { catchingStep } from './scene-jostle.js';

const { footing: settings, balance } = FOOTING, { clamp, lerp, smoothstep } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0);

/* A boot on its way: it starts from where it stood and is brought over to where the run wants it, `offset` being what is
   left between the two. */
export function beginStep({ from, wanted, turn }) {
  return { toe: from.clone(), offset: from.clone().sub(wanted.toe).setY(0), turn, age: 0, distance: Math.hypot(from.x - wanted.toe.x, from.z - wanted.toe.z), swings: false };
}

export function moveStep(step, { actor, seconds, wanted, turning, ahead, claim, pace = lerp(settings.swingSpeed, settings.reachSpeed, claim) }) {
  step.age += seconds;
  const share = Math.min(1, step.age / stepSeconds(actor, turning)), left = Math.min((1 - claim) ** 2, 1 - smoothstep(share, 0, 1)), clearance = clearanceOf(actor, wanted), clear = clearOf(share) * (1 - claim);
  if (clearance > settings.liftHeight) step.swings = true;
  const target = wanted.toe.clone().addScaledVector(step.offset, left).addScaledVector(ahead, (1 - left) * (1 - claim));
  target.y = Math.max(wanted.toe.y, STANDING_TOE + clear, STANDING_TOE + archOf(wanted.supports ? 0 : step.distance, Math.max(share, claim)));
  const facing = actor.heading + step.turn * left + clamp(turning * settings.leadSeconds, -settings.farthestLeadRadians, settings.farthestLeadRadians) * (1 - left);
  step.toe.copy(keepPace(step.toe, target, { velocity: actor.vel, seconds, claim, pace }));
  const isDue = wanted.supports ? step.toe.distanceTo(target) < settings.supportMetres : step.swings || isThere(step, left);
  const lands = isDue && claim === 0 && clearance < settings.landHeight && step.age > settings.shortestSeconds / 2;
  const yaw = new THREE.Quaternion().setFromAxisAngle(up, facing - actor.heading);
  return { toe: step.toe, facing, heelUp: wanted.heelUp, boot: yaw.multiply(wanted.boot), lands, clear: lands ? 0 : clear };
}

const isThere = ({ offset, turn }, left) => offset.length() * left < settings.landMetres && Math.abs(turn) * left < settings.landRadians;

// The faster he goes or turns, the quicker he sets his feet.
function stepSeconds({ vel }, turning) {
  return Math.max(settings.shortestSeconds, settings.stepSeconds - Math.hypot(vel.x, vel.z) * settings.secondsPerSpeed - Math.abs(turning) * settings.secondsPerTurn);
}

// How far the lowest part of a boot is off the grass, heel or toe.
export function clearanceOf(actor, { toe, boot }) {
  const ankle = toe.y - boneOffset(actor, 'LeftToeBase').applyQuaternion(boot).y;
  return Math.min(toe.y - STANDING_TOE, ankle - settings.ankleMetres * sizeOf(actor));
}

const clearOf = share => settings.clearMetres * Math.min(1, share * 4);

function archOf(distance, share) {
  const high = Math.min(settings.highestMetres, settings.liftMetres + settings.liftShare * distance);
  return high * Math.sin(Math.PI * share);
}

// Seen from the body, a boot goes no faster than a leg can swing it; it is off the grass before it goes anywhere, and
// until it is there.
function keepPace(from, target, { velocity, seconds, claim, pace }) {
  const carried = from.clone().addScaledVector(velocity, seconds), way = target.clone().sub(carried), swing = pace * seconds, climb = lerp(settings.climbSpeed, settings.reachSpeed, claim) * seconds;
  if (way.y > climb) way.y = climb;
  if (claim === 0 && from.y - STANDING_TOE < settings.clearMetres / 2 && way.y > 0) return from.clone().setY(from.y + way.y);
  const arrives = way.length() <= swing, next = carried.add(way.clampLength(0, swing));
  return arrives ? next : next.setY(Math.max(next.y, STANDING_TOE + settings.clearMetres));
}

/* Where a boot comes down beside the spot the run has for it: ahead of a man who only shuffles along, so that he passes
   over it, and against the push of a brake or a turn. */
export function shiftAhead(actor) {
  const shuffles = 1 - (actor.sceneGaitShare ?? 0), { push, share } = actor.sceneBalance ?? { push: new THREE.Vector3(), share: 0 };
  return actor.vel.clone().setY(0).multiplyScalar(settings.leadSeconds * shuffles).clampLength(0, settings.farthestLeadMetres)
    .add(push.clone().setY(0).multiplyScalar(-balance.footShare * share).clampLength(0, balance.farthestFootMetres)).add(catchingStep(actor));
}
