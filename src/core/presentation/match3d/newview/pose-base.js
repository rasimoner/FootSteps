import * as THREE from 'three';

// AnimationMixer skips writing unchanged tracks. Restore its unmodified sample before visual IK/overlays.
export function restorePoseBase(actor) {
  if (!actor.poseBase) return;
  for (const { bone, quaternion, position } of actor.poseBase) {
    bone.quaternion.copy(quaternion);
    bone.position.copy(position);
  }
}

export function rememberPoseBase(actor) {
  actor.poseBase ??= Object.values(actor.bones).map(bone => ({ bone, quaternion: new THREE.Quaternion(), position: new THREE.Vector3() }));
  for (const { bone, quaternion, position } of actor.poseBase) {
    quaternion.copy(bone.quaternion);
    position.copy(bone.position);
  }
}

export function armPosePole(actor, side) {
  const point = name => actor.bones[name].getWorldPosition(new THREE.Vector3());
  const other = side === 'Left' ? 'Right' : 'Left';
  const across = point(`${side}Arm`).sub(point(`${other}Arm`)).normalize();
  const up = point('Head').sub(point('Hips')).normalize();
  return across.addScaledVector(up, -0.6);
}

export function stableArmPole(actor, { side, direction, time }) {
  const desired = projectArmPole(armPosePole(actor, side), direction);
  actor.armPoles ??= {};
  const previous = actor.armPoles[side], elapsed = time - (previous?.time ?? time);
  if (previous && elapsed >= 0 && elapsed <= actor.poseSettings.maximumAnimationGapSeconds) {
    const pole = projectArmPole(previous.pole.clone(), direction);
    if (desired.dot(pole) < 0) desired.negate();
    desired.copy(pole.lerp(desired, 1 - Math.exp(-elapsed / actor.poseSettings.armPoleBlendSeconds)).normalize());
  }
  actor.armPoles[side] = { time, pole: desired.clone() };
  return desired;
}

function projectArmPole(pole, direction) {
  pole.addScaledVector(direction, -pole.dot(direction));
  if (pole.lengthSq() < Number.EPSILON) pole.set(0, -1, 0);
  return pole.normalize();
}

export function blendArmPose(actor, pose, weight) {
  pose.upper.quaternion.copy(pose.beforeUpper.slerp(pose.upper.quaternion, weight));
  pose.lower.quaternion.copy(pose.beforeLower.slerp(pose.lower.quaternion, weight));
  actor.model.updateMatrixWorld(true);
}
