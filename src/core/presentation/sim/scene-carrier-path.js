import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { bodyHeading, turnedTowards } from './scene-body-heading.js';
import { naturalPace } from './scene-stride-timing.js';

const { carry: settings, touch } = DRIBBLE_VIEW, HALF_STRIDE = 0.5, { bodyTurnRadiansPerSecond } = SIM_VIEW_DATA.pose;

/* Where the man with the ball gets to in the next moments, how he moves and looks then, and when each of his boots comes
   down in front of him. The motor's players speed up, brake and turn at an even rate, so the last pictures tell the next
   few. A ball he has `guarded` from somebody lies where the motor keeps it. */
export function carrierPath(actor, sample, { acceleration, turning, motorBall }) {
  const from = new THREE.Vector3(sample.position.x, 0, sample.position.z), velocity = new THREE.Vector3(sample.velocity.x, 0, sample.velocity.z);
  const facing = directionOf(sample.facing), pushes = Math.min(settings.lookAheadSeconds, stopsAfter({ velocity, acceleration, facing }));
  const velocityAt = after => velocity.clone().addScaledVector(acceleration, Math.min(after, pushes));
  const positionAt = after => from.clone().addScaledVector(velocity, Math.min(after, pushes)).addScaledVector(acceleration, Math.min(after, pushes) ** 2 / 2)
    .addScaledVector(velocityAt(pushes), Math.max(0, after - pushes));
  const facingAt = after => sample.facing + turning * Math.min(after, settings.turnsOnSeconds);
  const bodyAt = after => directionOf(turnedTowards(actor.heading, bodyHeading({ facing: facingAt(after), velocity: velocityAt(after) }), bodyTurnRadiansPerSecond * after));
  return { actor, facing, guarded: sample.motionMode === 'shield' ? motorBall.clone().sub(from).setY(0) : null, positionAt, velocityAt, bodyAt,
    runs: velocity.length() > settings.slowSpeed, steady: acceleration.length() < settings.steadyPush && Math.abs(turning) < settings.steadyTurn, steps: stepsOf(actor) };
}

const directionOf = heading => new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));

// A man who brakes comes to a stand; only one who has turned round already goes on the other way.
function stopsAfter({ velocity, acceleration, facing }) {
  const brakes = -velocity.dot(acceleration);
  return brakes > 0 && facing.dot(velocity) >= 0 ? velocity.lengthSq() / brakes : Infinity;
}

// The next moments at which a boot is as far in front of him as his stride takes it, the sooner one first.
function stepsOf(actor) {
  const pace = naturalPace(actor);
  if (!(pace > 0)) return [];
  const after = phase => ((phase - actor.phase) % 1 + 1) % 1 / pace;
  return [{ side: 'Right', after: after(touch.frontPhase) }, { side: 'Left', after: after(touch.frontPhase + HALF_STRIDE) }]
    .map(step => ({ ...step, half: HALF_STRIDE / pace })).toSorted((left, right) => left.after - right.after);
}
