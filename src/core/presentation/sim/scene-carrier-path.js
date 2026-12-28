import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { turnsSharply, turnStep } from '../../sim/sharp-turn.js';
import { bodyHeading, facingBall, turnedTowards, wrap } from './scene-body-heading.js';
import { simulationWorldHeading } from './scene-frame.js';
import { rolled } from './scene-rolling-ball.js';
import { naturalPace } from './scene-stride-timing.js';

const { carry: settings, touch } = DRIBBLE_VIEW, HALF_STRIDE = 0.5, STEP_SECONDS = 0.04, AHEAD_SECONDS = (MATCH_SIM_DATA.clock.stepSeconds - STEP_SECONDS) / 2, { bodyTurnRadiansPerSecond } = SIM_VIEW_DATA.pose;

/* Where the man with the ball gets to in the next moments, how he moves and looks then, and when each of his boots comes
   down in front of him: the way the motor takes him along his `course`. A ball he has `guarded` from somebody lies where
   the motor keeps it. */
export function carrierPath(actor, sample, { course, motorBall, ball }) {
  const wanted = course ?? asHeGoes(sample), moments = runAlong(sample, wanted), isGuarding = sample.motionMode === 'shield', from = moments[0].position;
  const positionAt = after => between(moments, 'position', after), velocityAt = after => between(moments, 'velocity', after);
  const headingAt = after => bodyHeading({ facing: momentAt(moments, after).facing, velocity: velocityAt(after) });
  const headingWithBall = after => isGuarding ? headingAt(after) : facingBall(headingAt(after), { bearing: bearingOf(rolled(ball, after).sub(positionAt(after))), speed: velocityAt(after).length() });
  const turnedAt = (heading, after) => directionOf(turnedTowards(actor.heading - actor.sceneTurned, heading, bodyTurnRadiansPerSecond * after)), later = momentAt(moments, settings.lookAheadSeconds);
  return { actor, facing: directionOf(sample.facing), wanted: directionOf(wanted.heading), positionAt, velocityAt, heading: headingWithBall(0),
    wayAt: after => turnedAt(headingAt(after), after), bodyAt: after => turnedAt(headingWithBall(after), after),
    guarded: isGuarding ? motorBall.clone().sub(from).setY(0) : null, setsOff: wanted.speed > 0 && Math.abs(wrap(wanted.heading - sample.facing)) > settings.straightRadians,
    knocksOn: !!wanted.knocksOn && !isGuarding, runs: moments[0].velocity.length() > settings.slowSpeed, brakes: moments[0].velocity.length() - later.velocity.length() > settings.steadyPush, steady: later.velocity.distanceTo(moments[0].velocity) < settings.steadyPush && Math.abs(wrap(later.facing - sample.facing)) < settings.steadyTurn, steps: stepsOf(actor) };
}

// A stretch that was kept before the motor told his course: he goes on as he does.
const asHeGoes = ({ velocity: { x, z }, facing }) => { const speed = Math.hypot(x, z); return { heading: speed > 0 ? bearingOf({ x, z }) : facing, speed, acceleration: 0, turnRate: 0, steersDirectly: true }; };

/* The motor's own way to move a man, a few pictures at a time. It takes him on at the speed he has at the end of its step,
   which is longer than the one here: he is a little ahead of what he would get to by speeding up evenly. */
function runAlong({ position, velocity, facing }, course) {
  let moment = { position: new THREE.Vector3(position.x, 0, position.z), velocity: new THREE.Vector3(velocity.x, 0, velocity.z), facing, turning: course.turning };
  const moments = [moment];
  for (let after = STEP_SECONDS; after <= settings.foreseenSeconds; after += STEP_SECONDS) {
    const turning = isTurningSharply(moment, course), next = turning ? roundPlantedFoot(moment, course) : straightOn(moment, course);
    moment = { ...next, turning, position: moment.position.clone().addScaledVector(next.velocity, STEP_SECONDS).addScaledVector(next.velocity.clone().sub(moment.velocity), AHEAD_SECONDS) };
    moments.push(moment);
  }
  return moments;
}

// He turns first, and goes where he looks.
function straightOn(moment, { heading, speed, acceleration, turnRate, steersDirectly }) {
  const facing = turnedTowards(moment.facing, heading, turnRate * STEP_SECONDS), going = steersDirectly ? directionOf(heading) : directionOf(facing).multiplyScalar(Math.max(0, Math.cos(heading - facing)));
  return { facing, velocity: moment.velocity.clone().add(going.multiplyScalar(speed).sub(moment.velocity).clampLength(0, acceleration * STEP_SECONDS)) };
}

const isTurningSharply = ({ velocity, facing, turning }, { heading, speed, powers }) => !!powers && turnsSharply({ velocity: onPitch(velocity), heading: asOnPitch(facing), powers }, { way: asOnPitch(heading), pace: speed, turning });

function roundPlantedFoot({ velocity, facing }, { heading, speed, powers }) {
  const next = turnStep({ velocity: onPitch(velocity), heading: asOnPitch(facing) }, { way: asOnPitch(heading), pace: speed, powers }, STEP_SECONDS);
  return { facing: simulationWorldHeading(next.heading), velocity: new THREE.Vector3(next.velocity.x, 0, next.velocity.y) };
}

// From the axes of the picture to those of the match; a heading goes there the way it comes from there.
const onPitch = ({ x, z }) => ({ x, y: z }), asOnPitch = simulationWorldHeading;

const momentAt = (moments, after) => moments[Math.min(moments.length - 1, Math.round(after / STEP_SECONDS))];

function between(moments, what, after) {
  const step = Math.min(moments.length - 2, Math.floor(after / STEP_SECONDS));
  return moments[step][what].clone().lerp(moments[step + 1][what], after / STEP_SECONDS - step);
}

const bearingOf = ({ x, z }) => Math.atan2(x, z);

const directionOf = heading => new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));

// The next moments at which a boot is as far in front of him as his stride takes it, the sooner one first.
function stepsOf(actor) {
  const pace = naturalPace(actor);
  if (!(pace > 0)) return [];
  const after = phase => ((phase - actor.phase) % 1 + 1) % 1 / pace;
  return [{ side: 'Right', after: after(touch.frontPhase) }, { side: 'Left', after: after(touch.frontPhase + HALF_STRIDE) }]
    .map(step => ({ ...step, half: HALF_STRIDE / pace })).toSorted((left, right) => left.after - right.after);
}
