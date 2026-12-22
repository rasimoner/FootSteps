import * as THREE from 'three';

export const neckBoneIndex = 13;
const spineIndex = 1, headIndex = 2;
const neckJoint = new THREE.Vector3(0, 1.495, -.024);
const skullJoint = new THREE.Vector3(0, 1.595, -.008);
const neckFollow = .30;
const alignedCollar = 1.478, alignedSkull = 1.565;
export const forwardSkullAlignment = .022;

export function skullAlignmentOffset(height, forward) {
  return forward * THREE.MathUtils.smoothstep(height, alignedCollar, alignedSkull);
}

function alignmentSlope(height, forward) {
  const t = THREE.MathUtils.clamp((height - alignedCollar) / (alignedSkull - alignedCollar), 0, 1);
  return forward * 6 * t * (1 - t) / (alignedSkull - alignedCollar);
}

// Translate the skull without scaling. Only the cervical transition shears, with zero
// displacement at the collar. Transform normals by the inverse transpose of that shear.
export function alignCervicalSurface(geometry, forward) {
  if (!forward) return;
  const { position, normal } = geometry.attributes;
  const direction = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i);
    position.setZ(i, position.getZ(i) + skullAlignmentOffset(height, forward));
    direction.fromBufferAttribute(normal, i);
    direction.y -= alignmentSlope(height, forward) * direction.z;
    direction.normalize();
    normal.setXYZ(i, ...direction.toArray());
  }
}

// Keep the original body bone indices. Only the portrait's cervical chain gains a joint.
// Both pivots are the existing recorded rig's bind-space joints, not new animation clips.
export function installArticulatedNeck(actor, forward = 0) {
  const body = actor.body, bones = body.skeleton.bones;
  const spine = bones[spineIndex], head = bones[headIndex];
  const neck = new THREE.Bone();
  neck.name = 'PortraitNeck';
  const spineBind = new THREE.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[spineIndex].clone().invert());
  neck.position.copy(neckJoint).sub(spineBind);
  spine.add(neck);
  neck.add(head);
  head.position.copy(skullJoint).sub(neckJoint);
  head.position.z += forward;
  body.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton([...bones, neck]), body.bindMatrix.clone());
  const originalSync = actor.syncBody;
  actor.syncBody = player => {
    originalSync(player);
    poseCervicalChain({ neck, head }, player.bones);
  };
}

// The neck follows the torso; the remaining recorded gaze rotation is carried by the head.
// The combined head orientation is preserved exactly relative to the torso.
export function poseCervicalChain({ neck, head }, source) {
  const gaze = source.Neck.quaternion.clone().multiply(source.Head.quaternion);
  neck.quaternion.identity().slerp(source.Neck.quaternion, neckFollow);
  head.quaternion.copy(neck.quaternion).invert().multiply(gaze);
}

export function articulatedNeckSkin({ height, forward, legacyHeadWeight }) {
  const anatomical = legacyHeadWeight >= .999;
  const head = anatomical
    ? Math.max(THREE.MathUtils.smoothstep(height, 1.565, 1.637), THREE.MathUtils.smoothstep(forward, .055, .088))
    : .18 * THREE.MathUtils.smoothstep(legacyHeadWeight, .55, .95);
  const neck = (1 - head) * THREE.MathUtils.smoothstep(legacyHeadWeight, 0, .52);
  return { indices: [headIndex, neckBoneIndex, spineIndex, 0], weights: [head, neck, Math.max(0,1-head-neck), 0] };
}
