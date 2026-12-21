import * as THREE from 'three';
import SCORPION from '../../../data/match-sim-scorpion.json';
import { applyAction, ACTIONS } from '../match3d/newview/actions.js';
import { sampleKeeperClip, blendKeeperPoses, applyKeeperAngles, applyKeeperRigPose } from './keeper-rig-pose.js';

const { timing, pose: settings } = SCORPION;
const ease = value => THREE.MathUtils.smoothstep(value, 0, 1);

function foldedPose(actor) {
  const pose = sampleKeeperClip(actor, 'gkReady', 0);
  applyAction(pose, 'scorpion', ACTIONS.scorpion.contact, 1);
  applyKeeperAngles(pose, SCORPION.contactAngles, 1);
  // Rotate and translate the pelvis in the rig's local coordinates, not the engine position.
  pose.Hips.quaternion.setFromEuler(new THREE.Euler(settings.contactPitch, 0, 0));
  pose.Hips.position.x = 0;
  pose.Hips.position.z = settings.contactForward;
  return pose;
}

function landedPose(actor) {
  const pose = foldedPose(actor);
  applyKeeperAngles(pose, SCORPION.landingAngles, 1);
  pose.Hips.quaternion.setFromEuler(new THREE.Euler(settings.landPitch, 0, 0));
  pose.Hips.position.z = settings.landForward;
  return pose;
}

function crouchPose(actor) {
  const pose = sampleKeeperClip(actor, 'gkReady', 0);
  applyKeeperAngles(pose, SCORPION.crouchAngles, 1);
  pose.Hips.quaternion.setFromEuler(new THREE.Euler(settings.crouchPitch, 0, 0));
  pose.Hips.position.x = 0;
  pose.Hips.position.z = settings.crouchForward;
  return pose;
}

function scorpionRecovery(actor, base, elapsed) {
  const crouch = timing.land + timing.settle + timing.kneel;
  const standing = crouch + timing.stand;
  if (elapsed <= timing.land + timing.settle) return landedPose(actor);
  const pose = crouchPose(actor);
  if (elapsed <= crouch) {
    return blendKeeperPoses(landedPose(actor), pose, ease((elapsed - timing.land - timing.settle) / timing.kneel));
  }
  return blendKeeperPoses(pose, base, ease((elapsed - crouch) / (standing - crouch + timing.release)));
}

export function poseScorpionSave(actor, base, { cue, time }) {
  if (!cue) return false;
  const elapsed = time - cue.contactTime;
  const duration = timing.land + timing.settle + timing.kneel + timing.stand + timing.release;
  if (elapsed < -timing.lead || elapsed >= duration) return false;
  const folded = foldedPose(actor);
  if (elapsed < 0) {
    const progress = ease(1 + elapsed / timing.lead);
    applyKeeperRigPose(actor, blendKeeperPoses(base, folded, progress), settings.contactLift * progress);
    const hips = actor.bones.Hips;
    hips.position.y += Math.max(0, settings.flightMinimumHipHeight - hips.getWorldPosition(new THREE.Vector3()).y);
    actor.model.updateMatrixWorld(true);
  } else if (elapsed < timing.land) {
    const progress = ease(elapsed / timing.land);
    applyKeeperRigPose(actor, blendKeeperPoses(folded, landedPose(actor), progress), settings.contactLift * (1 - progress));
  } else {
    applyKeeperRigPose(actor, scorpionRecovery(actor, base, elapsed));
  }
  return true;
}

// Insert the contact's actual local pose in the replay buffer, leaving the live rig unchanged.
export function recordScorpionContactPose(actor, time, record) {
  const base = sampleKeeperClip(actor, 'gkReady', 0);
  const live = Object.fromEntries(Object.keys(base).map(name => [name, {
    position: actor.bones[name].position.clone(), quaternion: actor.bones[name].quaternion.clone(),
  }]));
  try {
    poseScorpionSave(actor, base, { cue: { contactTime: time }, time });
    record();
  } finally {
    for (const [name, pose] of Object.entries(live)) {
      actor.bones[name].position.copy(pose.position);
      actor.bones[name].quaternion.copy(pose.quaternion);
    }
    actor.model.updateMatrixWorld(true);
  }
}
