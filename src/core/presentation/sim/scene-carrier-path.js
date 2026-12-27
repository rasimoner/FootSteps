import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { bodyHeading, facingBall, turnedTowards, wrap } from './scene-body-heading.js';
import { rolled } from './scene-rolling-ball.js';
import { naturalPace } from './scene-stride-timing.js';

const { carry: settings, touch } = DRIBBLE_VIEW, HALF_STRIDE = 0.5, STEP_SECONDS = 0.04, { bodyTurnRadiansPerSecond } = SIM_VIEW_DATA.pose;

/* Where the man with the ball gets to in the next moments, how he moves and looks then, and when each of his boots comes
   down in front of him: the way the motor takes him along his `course`. A ball he has `guarded` from somebody lies where
   the motor keeps it. */
export function carrierPath(actor, sample, { course, motorBall, ball }) {
  const wanted = course ?? asHeGoes(sample), moments = runAlong(sample, wanted), isGuarding = sample.motionMode === 'shield', from = moments[0].position;
  const positionAt = after => between(moments, 'position', after), velocityAt = after => between(moments, 'velocity', after);
  const headingAt = after => bodyHeading({ facing: momentAt(moments, after).facing, velocity: velocityAt(after) });
  const headingWithBall = after => isGuarding ? headingAt(after) : facingBall(headingAt(after), { bearing: bearingOf(rolled(ball, after).sub(positionAt(after))), speed: velocityAt(after).length() });
  const turnedAt = (heading, after) => directionOf(turnedTowards(actor.heading, heading, bodyTurnRadiansPerSecond * after)), later = momentAt(moments, settings.lookAheadSeconds);
  return { actor, facing: directionOf(sample.facing), positionAt, velocityAt, heading: headingWithBall(0),
    wayAt: after => turnedAt(headingAt(after), after), bodyAt: after => turnedAt(headingWithBall(after), after),
    guarded: isGuarding ? motorBall.clone().sub(from).setY(0) : null, setsOff: wanted.speed > 0 && Math.abs(wrap(wanted.heading - sample.facing)) > settings.straightRadians,
    runs: moments[0].velocity.length() > settings.slowSpeed, brakes: moments[0].velocity.length() - later.velocity.length() > settings.steadyPush, steady: later.velocity.distanceTo(moments[0].velocity) < settings.steadyPush && Math.abs(wrap(later.facing - sample.facing)) < settings.steadyTurn, steps: stepsOf(actor) };
}

// A stretch that was kept before the motor told his course: he goes on as he does.
const asHeGoes = ({ velocity: { x, z }, facing }) => { const speed = Math.hypot(x, z); return { heading: speed > 0 ? bearingOf({ x, z }) : facing, speed, acceleration: 0, turnRate: 0, steersDirectly: true }; };

// The motor's own way to move a man, a few pictures at a time: he turns first, and goes where he looks.
function runAlong({ position, velocity, facing: looks }, { heading, speed, acceleration, turnRate, steersDirectly }) {
  let moment = { position: new THREE.Vector3(position.x, 0, position.z), velocity: new THREE.Vector3(velocity.x, 0, velocity.z), facing: looks };
  const moments = [moment];
  for (let after = STEP_SECONDS; after <= settings.foreseenSeconds; after += STEP_SECONDS) {
    const facing = turnedTowards(moment.facing, heading, turnRate * STEP_SECONDS), going = steersDirectly ? directionOf(heading) : directionOf(facing).multiplyScalar(Math.max(0, Math.cos(heading - facing)));
    const change = going.multiplyScalar(speed).sub(moment.velocity).clampLength(0, acceleration * STEP_SECONDS), reached = moment.velocity.clone().add(change);
    moment = { facing, velocity: reached, position: moment.position.clone().addScaledVector(reached, STEP_SECONDS) };
    moments.push(moment);
  }
  return moments;
}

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
