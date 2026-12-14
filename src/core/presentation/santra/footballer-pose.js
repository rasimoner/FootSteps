import * as T from 'three';

const armAxis = new T.Vector3(0,0,1);
const quarter = new T.Quaternion().setFromAxisAngle(armAxis, Math.PI / 2);
const reverse = quarter.clone().invert();

// The source arms point sideways in bind space. The Santra sleeves point down.
function limbPose(bones, source, left) {
  const index = left ? 8 : 3, side = left ? 'Left' : 'Right';
  const bind = left ? quarter : reverse;
  bones[index].quaternion.copy(source[side+'UpLeg'].quaternion);
  bones[index+1].quaternion.copy(source[side+'Leg'].quaternion);
  bones[index+2].quaternion.copy(source[side+'Foot'].quaternion);
  bones[index+3].quaternion.copy(source[side+'Shoulder'].quaternion).multiply(source[side+'Arm'].quaternion).multiply(bind);
  bones[index+4].quaternion.copy(left ? reverse : quarter).multiply(source[side+'ForeArm'].quaternion).multiply(bind);
}

export function transferFootballerPose(bones, rig) {
  bones[0].position.copy(rig.Hips.position).multiplyScalar(.935);
  bones[0].quaternion.copy(rig.Hips.quaternion);
  bones[1].quaternion.copy(rig.Spine.quaternion).multiply(rig.Spine1.quaternion).multiply(rig.Spine2.quaternion);
  bones[2].quaternion.copy(rig.Neck.quaternion).multiply(rig.Head.quaternion);
  limbPose(bones, rig, true);
  limbPose(bones, rig, false);
}
