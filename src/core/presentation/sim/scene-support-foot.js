import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { boneOffset, sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { fallSeconds, passedShare, raisedHeel, stepTowards } from './scene-boot-step.js';
import { drawnToe, worldFromBody } from './scene-boot.js';

const { smoothstep, clamp } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0);
const { support: settings } = STRIKE_VIEW, { plantTurnLimitRadians } = SIM_VIEW_DATA.pose;

/* The boot he stands on while the other one strikes. It is on the grass a moment before the contact, wherever it has
   got to by then, and does not move again until the ball is away: the body goes on over it. Each picture takes it on
   from where the last one showed it, no faster than a foot can step.
   While a man who stands holds the button nobody knows when the contact will be; if he still drifts, short, low steps
   keep this foot under him, ready to stand on. `lands` is when the step he is in ends; without it the boot stands. */
export function standBesideBall(actor, { swing, seen, path, stood }) {
  const moment = readMoment(actor, { swing, seen, path, stood }), { last, stands } = moment;
  const lands = last && !stands ? inTime(moment, last.lands) : nextLanding(moment);
  if (lands == null && !stands) return null;
  const support = lands == null ? { ...last, facing: turnedOnGrass(last.facing, actor.heading) } : stepOn(moment, lands);
  return { ...support, yaw: actor.heading - support.facing, heelUp: support.turn * raisedHeel(actor, support), weight: standingShare(actor, { support, path }) };
}

function readMoment(actor, { swing: { strike, time }, seen, path, stood }) {
  const side = path.side === 'Left' ? 'Right' : 'Left', last = seen ? seen.support?.side === side && seen.support : standingOn(actor, side, stood[side]), stands = !!last && last.lands == null;
  const foot = stands ? last.target.clone() : worldFromBody(actor, drawnToe(actor, seen, side));
  return { actor, path, side, last, stands, foot, time, before: seen ? seen.time : strike.beganAt, contactAt: strike.dueAt };
}

// He may have been just putting that boot down.
const standingOn = (actor, side, target) => target && { side, target: target.clone().setY(STANDING_TOE), facing: actor.heading, turn: 1, lands: null };

/* How much of the leg is his stand: all of it until a moment after the contact, then it goes over into the run; sooner
   when the boot is left so far behind that it would hold the body down. */
export const supportShare = ({ elapsed }) => 1 - smoothstep(elapsed, settings.holdSeconds, settings.releaseSeconds);

function standingShare(actor, { support, path }) {
  const { holdSeconds, releaseSeconds, leftBehindMetres } = settings;
  return supportShare(path) * (1 - passedShare(actor, support, leftBehindMetres) * smoothstep(path.elapsed, holdSeconds, (holdSeconds + releaseSeconds) / 2));
}

/* When a step that starts now would end, or null while there is no reason to take one: it is too early for the only
   one he needs, or the boot he stands on may stay where it is. */
function nextLanding(moment) {
  const { time, before, contactAt, stands } = moment, settled = contactAt - settings.settledSeconds;
  const way = wayTo(moment, time + settings.stepSeconds), seconds = Math.max(settings.stepSeconds, way / settings.stepSpeed);
  if (contactAt < Infinity && time + seconds < settled) return stands ? null : inTime(moment, settled);
  const lands = inTime(moment, before + seconds);
  return stands && staysPut(moment, lands) ? null : lands;
}

/* A boot that has taken its step for this contact stays there, and so does one that could only slip a little way in the
   time left, unless his leg would no longer reach it at the contact. While nobody knows when the contact will be, and when it has been put off, it goes on once it is left
   behind. */
function staysPut(moment, lands) {
  const { before, contactAt, path, last: { landedFor } } = moment, { slipSeconds, nearMetres, strideMetres, leftBehindMetres: [, farthestMetres] } = settings;
  if (path.elapsed >= 0) return true;
  if (contactAt === Infinity || contactAt - landedFor > slipSeconds) return wayTo(moment, lands) < strideMetres;
  if (landedFor != null) return true;
  return moment.foot.distanceTo(beneathHip(moment, contactAt)) < farthestMetres && (lands - before < slipSeconds || wayTo(moment, lands) < nearMetres);
}

/* He would rather stand a little behind the ball than step late; but a boot he leaves too far behind him cannot carry
   him, so with little notice from the middle of a stride it comes down later, up to just before the contact. */
function inTime(moment, lands) {
  const { contactAt } = moment, latest = Math.min(shortestStep(moment, wayTo(moment, lands)), contactAt - settings.latestSeconds);
  return Math.min(lands, Math.max(contactAt - settings.settledSeconds, latest));
}

const wayTo = (moment, lands) => moment.foot.distanceTo(spotBeside(moment, lands));
const shortestStep = ({ before, foot }, way) => before + Math.max((way - settings.shortMetres) / settings.stepSpeed, fallSeconds(foot.y - STANDING_TOE));

function stepOn(moment, lands) {
  const { actor, side, last, foot, time, before, contactAt } = moment, { target, share, down } = stepTowards({ actor, side, foot, spot: spotBeside(moment, lands), time, before, lands });
  const turn = last?.turn ?? 0;
  return { side, target, facing: actor.heading, turn: turn + (1 - turn) * share, ...(down ? { lands: null, landedFor: contactAt } : { lands }) };
}

// Beside the ball where he will meet it, or as near to that as his leg gets when the boot comes down.
function spotBeside(moment, lands) {
  const { actor, path, time } = moment, { ball, point, recorded, velocity, inward, elapsed } = path, forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const met = recorded ? point.clone() : ball.clone().addScaledVector(velocity, elapsed > -Infinity ? -elapsed : lands - time);
  const right = new THREE.Vector3(-forward.z, 0, forward.x), beneath = beneathHip(moment, lands);
  return met.addScaledVector(forward, -settings.behind).addScaledVector(right, inward * settings.side).setY(0)
    .sub(beneath).clampLength(0, settings.reachMetres * sizeOf(actor)).add(beneath).setY(STANDING_TOE);
}

// Where the boot stands that is right under him by then.
function beneathHip({ actor, path: { velocity }, side, time }, then) {
  const hip = actor.bones[`${side}UpLeg`].getWorldPosition(new THREE.Vector3()).addScaledVector(velocity, then - time);
  return hip.add(boneOffset(actor, `${side}ToeBase`).applyAxisAngle(up, actor.heading)).setY(0);
}

// The boot gives a little when the body turns over it.
const turnedOnGrass = (facing, heading) => heading - clamp(Math.atan2(Math.sin(heading - facing), Math.cos(heading - facing)), -plantTurnLimitRadians, plantTurnLimitRadians);
