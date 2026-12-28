import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { balance: settings } = FOOTING, { pose } = SIM_VIEW_DATA, up = new THREE.Vector3(0, 1, 0);

/* The motor changes his speed ten times a second; what his body shows of it follows a little behind and smoothly. */
export function followPace(actor, { seconds, starts }) {
  if (starts || !actor.pace || seconds > pose.maximumAnimationGapSeconds) actor.pace = actor.vel.clone();
  else actor.pace.lerp(actor.vel, 1 - Math.exp(-seconds / settings.followSeconds));
}

/* How that pace changes, taken from the way he was drawn. A man who brakes, sets off or turns has his weight on the
   other side of his feet: he leans the way he is pushed, and his knees give under it. So he does the way he pretends to go. */
export function feelPush(actor, { seconds, upright, feigned }) {
  const last = actor.sceneBalance;
  if (!last || !(seconds > 0) || seconds > pose.maximumAnimationGapSeconds) return actor.sceneBalance = { push: new THREE.Vector3(), share: 0 };
  const follow = 1 - Math.exp(-seconds / settings.followSeconds), ease = seconds / settings.easeSeconds;
  const pushed = actor.vel.clone().sub(actor.pace).divideScalar(settings.followSeconds);
  last.push.lerp(feigned ? pushed.add(feigned) : pushed, follow);
  last.share = THREE.MathUtils.clamp(last.share + (upright ? ease : -ease), 0, 1);
  return last;
}

// How hard he brakes, 1 being as hard as he can: he does that in short, quick steps.
export function brakingShare({ pace, sceneBalance }) {
  if (!sceneBalance || pace.lengthSq() < Number.EPSILON) return 0;
  return THREE.MathUtils.clamp(-sceneBalance.push.dot(pace.clone().normalize()) / settings.hardestBrake, 0, 1);
}

// The way he leans, as a turn of the whole body about his feet.
export function leanInto(actor, { push, share }) {
  const steepness = Math.min(push.length() / settings.gravity * settings.leanShare, Math.tan(THREE.MathUtils.degToRad(settings.steepestDegrees))) * share;
  if (steepness <= 0) return;
  const axis = up.clone().cross(push).normalize();
  actor.model.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, Math.atan(steepness)));
}

// How far his hips give: most when he brakes or cuts, less when he only sets off.
export function hipsGive(actor, { push, share }) {
  const { sinkMetres, sinkAcceleration, forwardSinkShare } = settings, strength = push.length();
  if (strength === 0) return 0;
  const forward = Math.max(0, (push.x * Math.sin(actor.heading) + push.z * Math.cos(actor.heading)) / strength);
  return share * sinkMetres * Math.min(1, strength / sinkAcceleration) * THREE.MathUtils.lerp(1, forwardSinkShare, forward);
}
