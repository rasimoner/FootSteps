import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import RESTART_DATA from '../../../data/match-sim-restarts.json';

const tune = SIM_VIEW_DATA.bicycle, motion = RESTART_DATA.aerial.bicycle;
const ease = (value, start, end) => THREE.MathUtils.smoothstep(value, start, end);
const axis = new THREE.Vector3(1, 0, 0);

export function simulationBicycleCue(sample, frame) {
  if (frame.goalScene || sample.celebration) return null;
  const prep = frame.contacts.findLast(event => event.type === 'bicyclePreparation'
    && event.fromId === sample.id && event.technique.half === frame.half && event.time <= frame.physicsTime);
  if (!prep) return null;
  const hit = frame.contacts.findLast(event => event.type === 'aerialContact' && event.kind === 'bicycle'
    && event.fromId === sample.id && event.time >= prep.time && event.time <= frame.physicsTime + MATCH_SIM_DATA.clock.epsilon);
  const contactTime = hit?.time ?? prep.technique.contactTime;
  return frame.physicsTime <= contactTime + motion.recoverySeconds ? { prep, hit, contactTime } : null;
}

export function poseSimulationBicycle(runtime, actor, frame) {
  const cue = actor.sceneBicycle;
  if (!cue) return;
  const elapsed = frame.physicsTime - cue.contactTime;
  const profile = bicycleProfile(elapsed, cue.contactTime - cue.prep.time);
  const hips = actor.bones.Hips;
  // Rotate about the actual skeleton hip, not a translated world model root.
  // In V2 neither the rig nor its IK determines the ball's position or outcome.
  hips.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, -profile.pitch));
  actor.model.position.y += Math.max(0, profile.lift);
  hips.position.y += Math.min(0, profile.lift);
  actor.model.updateMatrixWorld(true);
  reachBicycleContact(runtime, actor, { cue, elapsed });
  poseBicycleScissor(runtime, actor, { cue, elapsed });
  if (elapsed > 0) keepBicycleBodyAboveGround(actor);
  actor.scenePlants = {};
}

function bicycleProfile(elapsed, lead) {
  if (elapsed <= 0) {
    const progress = ease(elapsed, -lead, 0);
    return { pitch: tune.maximumPitch * progress, lift: tune.jumpLift * progress };
  }
  if (elapsed < tune.landingSeconds) {
    const progress = ease(elapsed, 0, tune.landingSeconds);
    return { pitch: THREE.MathUtils.lerp(tune.maximumPitch, tune.landingPitch, progress),
      lift: THREE.MathUtils.lerp(tune.jumpLift, -tune.landingHipDrop, progress) };
  }
  const rise = ease(elapsed, tune.groundSeconds, motion.recoverySeconds);
  return { pitch: tune.landingPitch * (1 - rise), lift: -tune.landingHipDrop * (1 - rise) };
}

function reachBicycleContact(runtime, actor, { cue, elapsed }) {
  const weight = elapsed < 0 ? ease(elapsed, -(cue.contactTime - cue.prep.time), 0)
    : 1 - ease(elapsed, 0, tune.releaseSeconds);
  if (!weight) return;
  const contact = cue.hit ?? cue.prep;
  const forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const target = new THREE.Vector3(contact.fromPos.x, contact.height + MATCH_SIM_DATA.ball.radius, contact.fromPos.y);
  // The boot meets the rear surface of the ball, then follows through independently.
  target.addScaledVector(forward, MATCH_SIM_DATA.ball.radius + tune.jumpLift * (1 - weight));
  const pole = forward.clone().setY(tune.jumpLift);
  reachRaisedBoot(runtime, actor, { target, weight, pole });
}

function reachRaisedBoot(runtime, actor, { target, weight, pole }) {
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), actor.heading);
  const pitch = new THREE.Quaternion().setFromAxisAngle(axis, tune.bootPitch * weight);
  const orientation = yaw.clone().multiply(pitch), toe = actor.bones.RightToeBase;
  // The existing IK uses a level boot. Solve the ankle for the raised instep
  // first, then tip that same boot instead of moving its toe to the target.
  const correction = toe.position.clone().applyQuaternion(yaw).sub(toe.position.clone().applyQuaternion(orientation));
  runtime.footIK(actor, 'Right', target.clone().add(correction), weight, pole);
  const foot = actor.bones.RightFoot;
  foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(orientation));
  actor.model.updateMatrixWorld(true);
}

function poseBicycleScissor(runtime, actor, { cue, elapsed }) {
  const weight = elapsed < 0 ? ease(elapsed, -(cue.contactTime - cue.prep.time), 0)
    : 1 - ease(elapsed, 0, tune.landingSeconds);
  if (!weight) return;
  const forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const target = actor.bones.LeftUpLeg.getWorldPosition(new THREE.Vector3()).addScaledVector(forward, tune.scissorForward);
  target.y -= tune.scissorBelowHip;
  runtime.footIK(actor, 'Left', target, weight, forward);
}

function keepBicycleBodyAboveGround(actor) {
  const low = Math.min(...['LeftToeBase', 'RightToeBase', 'Head', 'Hips', 'LeftHand', 'RightHand', 'LeftLeg', 'RightLeg']
    .map(name => actor.bones[name].getWorldPosition(new THREE.Vector3()).y));
  if (low < SIM_VIEW_DATA.pose.plantHeight) actor.bones.Hips.position.y += SIM_VIEW_DATA.pose.plantHeight - low;
}
