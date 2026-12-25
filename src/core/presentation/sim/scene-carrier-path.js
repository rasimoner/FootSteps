import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import { naturalPace } from './scene-stride-timing.js';

const { carry: settings, touch } = DRIBBLE_VIEW, HALF_STRIDE = 0.5;

/* Where the man with the ball gets to in the next moments, how he moves then, and when each of his boots comes down in
   front of him. The motor's players speed up, brake and turn at an even rate, so the last picture tells the next few.
   His legs go with his body, also when he goes sideways or backwards. A ball he has `guarded` from somebody lies where
   the motor keeps it. */
export function carrierPath(actor, sample, { acceleration, motorBall }) {
  const from = new THREE.Vector3(sample.position.x, 0, sample.position.z), velocity = new THREE.Vector3(sample.velocity.x, 0, sample.velocity.z);
  const facing = new THREE.Vector3(Math.sin(sample.facing), 0, Math.cos(sample.facing)), pushes = Math.min(settings.lookAheadSeconds, stopsAfter({ velocity, acceleration, facing }));
  const velocityAt = after => velocity.clone().addScaledVector(acceleration, Math.min(after, pushes));
  const positionAt = after => from.clone().addScaledVector(velocity, Math.min(after, pushes)).addScaledVector(acceleration, Math.min(after, pushes) ** 2 / 2)
    .addScaledVector(velocityAt(pushes), Math.max(0, after - pushes));
  const directionAt = after => { const then = velocityAt(after); return then.length() > settings.slowSpeed ? then.normalize() : facing.clone(); };
  const body = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading)), bodyAt = after => directionAt(after).dot(body) > Math.cos(settings.sidewaysRadians) ? directionAt(after) : body.clone();
  return { actor, facing, guarded: sample.motionMode === 'shield' ? motorBall.clone().sub(from).setY(0) : null, positionAt, bodyAt, velocityAt, directionAt, runs: velocity.length() > settings.slowSpeed, steady: acceleration.length() < settings.steadyPush, steps: stepsOf(actor) };
}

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
