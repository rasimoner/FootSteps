import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { keeperPuntHandTarget } from './scene-keeper-punt.js';
import { simulationKeeperGrip } from './scene-grip.js';
import { simulationWorldPoint } from './scene-frame.js';
import { extraRise, sizeOf } from '../match3d/newview/rig.js';

// Observed possession closes the gloves around a reachable chest grip, through the existing recovery pose.
export function poseSimulationHands(runtime, actor, frame) {
  const punch = observedPunch(actor, frame);
  if (punch) { reachWithBothHands(runtime, actor, punch); return; }
  const follow = actor.keeper ? null : throwFollowThrough(actor, frame);
  if (follow) { reachWithBothHands(runtime, actor, follow); return; }
  if (actor.sceneSaves || !actor.keeper && frame.ball.heldBy !== actor.id) return;
  const grip = observedGrip(actor, frame);
  if (!grip || grip.weight <= 0) return;
  const punt = keeperPuntHandTarget(actor, frame);
  if (punt) grip.target.lerp(punt.point, punt.weight);
  reachWithBothHands(runtime, actor, grip);
}

export function reachWithBothHands(runtime, actor, grip) {
  const right = actor.bones.RightArm.getWorldPosition(new THREE.Vector3())
    .sub(actor.bones.LeftArm.getWorldPosition(new THREE.Vector3())).normalize();
  for (const side of ['Left', 'Right']) {
    const target = grip.target.clone().addScaledVector(right, (grip.spread ?? SIM_VIEW_DATA.pose.gloveOffsetMetres) * (side === 'Left' ? -1 : 1));
    runtime.handIK(actor, side, target, grip.weight);
  }
}

/* Animate only an observed glove contact. No ball or horizontal root movement belongs to the pose. A keeper who has seen it coming goes up for it
   by himself. */
function observedPunch(actor, frame) {
  if (!actor.keeper || actor.sceneSaves || frame.ball.heldBy === actor.id) return null;
  const settings = SIM_VIEW_DATA.pose.keeperPunch;
  const contact = frame.contacts.findLast(event => event.type === 'keeperPunch' && event.fromId === actor.id
    && event.time <= frame.physicsTime + settings.prepareSeconds);
  if (!contact) return null;
  const elapsed = frame.physicsTime - contact.time;
  if (elapsed >= settings.recoverSeconds) return null;
  const follow = THREE.MathUtils.smoothstep(elapsed, 0, settings.recoverSeconds);
  const weight = THREE.MathUtils.smoothstep(elapsed, -settings.prepareSeconds, 0) * (1 - follow);
  const point = simulationWorldPoint(contact.toPos, contact.height), target = new THREE.Vector3(point.x, point.y, point.z);
  const direction = new THREE.Vector3(frame.ball.velocity.x, 0, frame.ball.velocity.z).normalize();
  if (elapsed > 0) target.addScaledVector(direction, follow * settings.followMetres);
  const rise = settings.liftMetres * THREE.MathUtils.smoothstep(contact.height, ...settings.liftHeight) + extraRise(actor, contact.height);
  actor.bones.Hips.position.y += weight * Math.max(0, rise) / sizeOf(actor);
  actor.model.updateMatrixWorld(true);
  return { target, weight, spread: settings.spreadMetres };
}

function observedGrip(actor, frame) {
  const holding = frame.ball.heldBy === actor.id;
  if (!actor.keeper) return holding ? { target: throwGrip(actor, frame), weight: 1 } : null;
  const claim = frame.contacts.findLast(event => event.type === 'keeperClaim' && event.fromId === actor.id && event.time <= frame.physicsTime);
  if (!claim) return holding ? { target: simulationKeeperGrip(actor), weight: 1 } : null;
  const release = frame.contacts.findLast(event => ['keeperDistribution', 'pass', 'shot'].includes(event.type)
    && event.time > claim.time && event.time <= frame.physicsTime);
  const elapsed = frame.physicsTime - claim.time, duration = SIM_VIEW_DATA.pose.handGripSeconds;
  const weight = THREE.MathUtils.smoothstep(elapsed, 0, duration);
  if (holding) return { target: simulationKeeperGrip(actor), weight };
  if (!release) return null;
  const fade = 1 - THREE.MathUtils.smoothstep(frame.physicsTime - release.time, 0, duration);
  return { target: simulationKeeperGrip(actor), weight: weight * fade };
}

// A thrower holds the ball over his own head wherever the restart spot was marked. The simulation knows one height
// for everyone; he holds it that much higher or lower as he is taller or shorter.
function throwGrip(actor, frame) {
  const forward = SIM_VIEW_DATA.pose.throwGripForwardMetres;
  return new THREE.Vector3(actor.pos.x + Math.sin(actor.heading) * forward, frame.ball.position.y * sizeOf(actor), actor.pos.z + Math.cos(actor.heading) * forward);
}

// After the release both hands travel on, forward and down through the line of the throw, instead of snapping to a loose pose.
function throwFollowThrough(actor, frame) {
  const settings = SIM_VIEW_DATA.pose.throwFollow;
  const release = frame.contacts.findLast(event => event.type === 'pass' && event.restartKind === 'throwIn'
    && event.fromId === actor.id && event.time <= frame.physicsTime);
  if (!release) return null;
  const progress = (frame.physicsTime - release.time) / settings.seconds;
  if (progress < 0 || progress >= 1) return null;
  const swing = THREE.MathUtils.smoothstep(progress, 0, 1), reach = THREE.MathUtils.lerp(settings.startForwardMetres, settings.endForwardMetres, swing);
  const target = new THREE.Vector3(actor.pos.x + Math.sin(actor.heading) * reach, sizeOf(actor) * THREE.MathUtils.lerp(settings.startHeightMetres, settings.endHeightMetres, swing),
    actor.pos.z + Math.cos(actor.heading) * reach);
  return { target, spread: settings.spreadMetres, weight: 1 - THREE.MathUtils.smoothstep(progress, settings.fadeFrom, 1) };
}
