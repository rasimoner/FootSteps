import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import { heightOf, lowestEdge } from '../match3d/newview/leg-joints.js';
import { legOf } from '../match3d/newview/leg-reach.js';
import { sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { aimAt, swingShare, swingToMeet, swingToStand, swingTowards } from './scene-boot-pace.js';
import { withinStride } from './scene-leg-stretch.js';
import { catchingStep } from './scene-jostle.js';

const { footing: settings, balance, pace } = FOOTING, { clamp, lerp, smoothstep } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0);

/* A boot on its way: it starts from where it stood and is brought over to where the run wants it, `offset` being what is
   left between the two. */
export function beginStep({ from, wanted, turn }) {
  return { toe: from.clone(), offset: from.clone().sub(wanted.toe).setY(0), turn, age: 0, distance: Math.hypot(from.x - wanted.toe.x, from.z - wanted.toe.z), swings: false };
}

export function moveStep(step, moment) {
  const { actor, seconds, wanted, turning, claim, fastest = lerp(settings.swingSpeed, settings.reachSpeed, claim) } = moment;
  step.age += seconds;
  if (clearanceOf(actor, wanted) > settings.liftHeight) step.swings = true;
  const share = Math.min(1, step.age / stepSeconds(actor, turning)), left = Math.min((1 - claim) ** 2, 1 - smoothstep(share, 0, 1)), target = targetOf(step, { ...moment, share, left });
  const facing = actor.heading + step.turn * left + clamp(turning * settings.leadSeconds, -settings.farthestLeadRadians, settings.farthestLeadRadians) * (1 - left);
  goOnWay(step, target, { ...moment, fastest });
  const yaw = new THREE.Quaternion().setFromAxisAngle(up, facing - actor.heading);
  return { toe: step.toe, facing, heelUp: wanted.heelUp, boot: yaw.multiply(wanted.boot), lands: claim === 0 && comesDown(step, { actor, wanted, target, left }) };
}

// Where the boot would be in this picture if a leg could put it there at once.
function targetOf(step, { actor, wanted, ahead, claim, share, left }) {
  const clear = clearOf(share) * (1 - claim), target = wanted.toe.clone().addScaledVector(step.offset, left).addScaledVector(ahead, (1 - left) * (1 - claim));
  return target.setY(Math.max(wanted.toe.y, STANDING_TOE + clear, heightOver(actor, step.side, { boot: wanted.boot, clear }), STANDING_TOE + archOf(wanted.supports ? 0 : step.distance, Math.max(share, claim))));
}

function goOnWay(step, target, { actor, seconds, wanted, claim, meets, fastest }) {
  const limits = { velocity: actor.vel, seconds, fastest, readies: actor.sceneShortSteps };
  if (!(seconds > 0)) return;
  const next = meets ? swingToMeet(step, { ...meets, ...limits }) : claim > 0 ? swingToStand(step, { place: overGrass(step, target), ...limits }) : swingOn(step, withinStride(actor, step.side, { toe: target, boot: wanted.boot }), limits);
  step.toe.addScaledVector(next.add(actor.vel), seconds);
}

// Wherever a boot is to be put down, it goes there over the grass and not along it.
function overGrass({ toe }, place) {
  const left = Math.hypot(place.x - toe.x, place.z - toe.z);
  return left < pace.standsFrom ? place : place.clone().setY(Math.max(place.y, STANDING_TOE + THREE.MathUtils.clamp(left * settings.stepShare, pace.glideHeight, settings.clearMetres)));
}

/* It has been where the run swings it, or has got to where it was to go, and both the run and the leg have it low. One that has
   been up for long is put down sooner: while it was at the ball, the run has had it down already. */
function comesDown(step, { actor, wanted, target, left }) {
  const isDue = wanted.supports ? step.toe.distanceTo(target) < settings.supportMetres : step.swings || isThere(step, left);
  const highest = actor.sceneUpFor[step.side] > settings.longestUpSeconds ? settings.overdueLandHeight : settings.landHeight;
  return isDue && step.age > settings.shortestSeconds / 2 && [wanted.toe, step.toe].every(toe => clearanceOf(actor, { toe, boot: wanted.boot }) < highest);
}

const isThere = ({ offset, turn }, left) => offset.length() * left < settings.landMetres && Math.abs(turn) * left < settings.landRadians;

// The faster he goes or turns, the quicker he sets his feet.
function stepSeconds({ vel }, turning) {
  return Math.max(settings.shortestSeconds, settings.stepSeconds - Math.hypot(vel.x, vel.z) * settings.secondsPerSpeed - Math.abs(turning) * settings.secondsPerTurn);
}

// How far the lowest part of a boot is off the grass, heel or toe.
export function clearanceOf(actor, { toe, boot }) {
  const ankle = toe.y - heightOf(legOf(actor, 'Left').sole, boot);
  return Math.min(toe.y - STANDING_TOE, ankle - settings.ankleMetres * sizeOf(actor));
}

// How high the toe of a boot is that has all of its sole so far off the grass.
export function heightOver(actor, side, { boot, clear }) {
  const size = sizeOf(actor), ankle = heightOf(legOf(actor, side).sole, boot);
  return clear + Math.max(-lowestEdge(side, boot) * size, settings.ankleMetres * size + ankle);
}

const clearOf = share => settings.clearMetres * Math.min(1, share * 4);

function archOf(distance, share) {
  const high = Math.min(settings.highestMetres, settings.liftMetres + settings.liftShare * distance);
  return high * Math.sin(Math.PI * share);
}

/* Seen from the body, a boot goes no faster than a leg can swing it, nor does it set off or stop more suddenly; it is off the
   grass before it goes anywhere, and until it is there. */
function swingOn(step, place, { velocity, seconds, fastest, readies }) {
  step.aim = aimAt(step.aim, place, { velocity, seconds });
  const { toe } = step, next = swingTowards(step, { velocity, seconds, fastest, share: swingShare(seconds, readies) });
  if (toe.y - STANDING_TOE < settings.clearMetres / 2 && place.y > toe.y) return next.set(-velocity.x, next.y, -velocity.z);
  const lowest = STANDING_TOE + settings.clearMetres - toe.y, left = toe.clone().addScaledVector(next, seconds).addScaledVector(velocity, seconds).distanceTo(place);
  return left > settings.landMetres ? next.setY(Math.max(next.y, lowest / seconds - velocity.y)) : next;
}

/* Where a boot comes down beside the spot the run has for it: ahead of a man who only shuffles along, so that he passes
   over it, and against the push of a brake or a turn. */
export function shiftAhead(actor) {
  const shuffles = 1 - (actor.sceneGaitShare ?? 0), { push, share } = actor.sceneBalance ?? { push: new THREE.Vector3(), share: 0 };
  return actor.vel.clone().setY(0).multiplyScalar(settings.leadSeconds * shuffles).clampLength(0, settings.farthestLeadMetres)
    .add(push.clone().setY(0).multiplyScalar(-balance.footShare * share).clampLength(0, balance.farthestFootMetres)).add(catchingStep(actor));
}
