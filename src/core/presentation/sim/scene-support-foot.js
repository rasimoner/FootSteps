import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { boneOffset, sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { drawnToe, worldFromBody } from './scene-boot.js';

const { smoothstep, clamp, degToRad } = THREE.MathUtils, up = new THREE.Vector3(0, 1, 0);
const { support: settings } = STRIKE_VIEW, { plantTurnLimitRadians } = SIM_VIEW_DATA.pose;

/* The boot he stands on while the other one strikes. It is on the grass a moment before the contact, wherever it has
   got to by then, and does not move again until the ball is away: the body goes on over it. Each picture takes it on
   from where the last one showed it, no faster than a foot can step.
   With the button still down nobody knows when the contact will be, so a runner goes on in short, low steps that keep
   this foot under him, ready to stand on. `lands` is when the step he is in ends; without it the boot stands. */
export function standBesideBall(actor, { swing, seen, path }) {
  const moment = readMoment(actor, { swing, seen, path }), { last, stands } = moment;
  const lands = last && !stands ? inTime(moment, last.lands) : nextLanding(moment);
  if (lands == null && !stands) return null;
  const support = lands == null ? { ...last, facing: turnedOnGrass(last.facing, actor.heading) } : stepOn(moment, lands);
  return { ...support, yaw: actor.heading - support.facing, heelUp: support.turn * raisedHeel(actor, support) };
}

function readMoment(actor, { swing: { strike, time }, seen, path }) {
  const side = path.side === 'Left' ? 'Right' : 'Left', last = seen?.support?.side === side ? seen.support : null, stands = !!last && last.lands == null;
  const foot = stands ? last.target.clone() : worldFromBody(actor, drawnToe(actor, seen, side));
  return { actor, path, side, last, stands, foot, time, before: seen ? seen.time : strike.beganAt, contactAt: strike.contactAt ?? Infinity };
}

/* How much of the leg is his stand: all of it until a moment after the contact, then it goes over into the run. */
export const supportShare = ({ elapsed }) => 1 - smoothstep(elapsed, settings.holdSeconds, settings.releaseSeconds);

/* When a step that starts now would end, or null while there is no reason to take one: it is too early for the only
   one he needs, or the boot stands well enough already, or no step would end in time. */
function nextLanding(moment) {
  const { time, before, contactAt, path, stands } = moment, decided = contactAt < Infinity, settled = contactAt - settings.settledSeconds;
  const way = wayTo(moment, time + settings.stepSeconds), seconds = Math.max(settings.stepSeconds, way / settings.stepSpeed);
  if (decided && time + seconds < settled) return null;
  if (stands && (path.elapsed >= 0 || shortestStep(moment, way) > settled || way < (decided ? settings.nearMetres : settings.strideMetres))) return null;
  return inTime(moment, before + seconds);
}

/* He would rather stand a little behind the ball than step late; but a boot he leaves too far behind him cannot carry
   him, so with little notice from the middle of a stride it comes down later, up to just before the contact. */
function inTime(moment, lands) {
  const { contactAt } = moment, latest = Math.min(shortestStep(moment, wayTo(moment, lands)), contactAt - settings.latestSeconds);
  return Math.min(lands, Math.max(contactAt - settings.settledSeconds, latest));
}

const wayTo = (moment, lands) => moment.foot.distanceTo(spotBeside(moment, lands));
const shortestStep = ({ before }, way) => before + Math.max(0, way - settings.shortMetres) / settings.stepSpeed;

function stepOn(moment, lands) {
  const { actor, side, last, foot, time, before } = moment, share = time < lands ? (time - before) / (lands - before) : 1;
  const way = spotBeside(moment, lands).sub(foot), farthest = settings.stepSpeed * (time - before), ahead = Math.hypot(way.x, way.z) * (1 - share);
  const height = share < 1 ? STANDING_TOE + Math.min(settings.liftMetres, ahead * settings.liftShare) : STANDING_TOE;
  const drop = clamp((height - foot.y) * share, -farthest, farthest);
  const target = way.setY(0).multiplyScalar(share).clampLength(0, Math.sqrt(farthest ** 2 - drop ** 2)).add(foot).setY(foot.y + drop);
  const turn = last?.turn ?? 0, down = share === 1 && target.y <= STANDING_TOE;
  return { side, target, facing: actor.heading, turn: turn + (1 - turn) * share, lands: down ? null : lands };
}

// Beside the ball where he will meet it, or as near to that as his leg gets when the boot comes down.
function spotBeside({ actor, path, side, time }, lands) {
  const { ball, point, recorded, velocity, inward, elapsed } = path, forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const met = recorded ? point.clone() : ball.clone().addScaledVector(velocity, elapsed > -Infinity ? -elapsed : lands - time);
  const hip = actor.bones[`${side}UpLeg`].getWorldPosition(new THREE.Vector3()).addScaledVector(velocity, lands - time);
  const flat = boneOffset(actor, `${side}ToeBase`).applyAxisAngle(up, actor.heading).setY(0);
  const right = new THREE.Vector3(-forward.z, 0, forward.x), beneath = hip.add(flat).setY(0);
  return met.addScaledVector(forward, -settings.behind).addScaledVector(right, inward * settings.side).setY(0)
    .sub(beneath).clampLength(0, settings.reachMetres * sizeOf(actor)).add(beneath).setY(STANDING_TOE);
}

// Once the body has gone on over the boot, the heel comes up and he pushes off his toes.
function raisedHeel(actor, { side, target }) {
  const hip = actor.bones[`${side}UpLeg`].getWorldPosition(new THREE.Vector3());
  const passed = (hip.x - target.x) * Math.sin(actor.heading) + (hip.z - target.z) * Math.cos(actor.heading);
  return degToRad(settings.heelUpDegrees) * smoothstep(passed, ...settings.heelUpMetres.map(metres => metres * sizeOf(actor)));
}

// The boot gives a little when the body turns over it.
const turnedOnGrass = (facing, heading) => heading - clamp(Math.atan2(Math.sin(heading - facing), Math.cos(heading - facing)), -plantTurnLimitRadians, plantTurnLimitRadians);
