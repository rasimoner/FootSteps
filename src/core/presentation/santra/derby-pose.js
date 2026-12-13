import * as T from 'three';
import rigData from '../../../assets/models/footballer-rig.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { loadRig } from '../match3d/newview/rig.js';
import { createRuntime, analyseGait } from '../match3d/newview/runtime.js';
import { createSimulationActors } from '../sim/scene-actors.js';
import { createSimulationBallAnchor } from '../sim/scene-grip.js';
import { simulationSceneKit } from '../sim/scene-kits.js';

function describe(player) {
  const home = player.teamId === 'home', side = home ? 'user' : 'opp';
  const colors = home ? { primaryColor:'#c20927', secondaryColor:'#ffad13' } : { primaryColor:'#112450', secondaryColor:'#fdd928' };
  return { key:player.id, id:player.id, no:player.number, side, role:player.slot,
    keeper:player.slot === 'GK', kit:simulationSceneKit(colors,{ ...player, teamId:side }) };
}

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

function retarget(actor, source) {
  const { mesh, bones } = actor, rig = source.bones;
  mesh.position.copy(source.model.position);
  mesh.quaternion.copy(source.model.quaternion);
  mesh.visible = !source.offPitch;
  if (source.keeper) {
    source.model.visible = mesh.visible;
    mesh.visible = false;
    return;
  }
  source.model.visible = false;
  bones[0].position.copy(rig.Hips.position).multiplyScalar(.935);
  bones[0].quaternion.copy(rig.Hips.quaternion);
  bones[1].quaternion.copy(rig.Spine.quaternion).multiply(rig.Spine1.quaternion).multiply(rig.Spine2.quaternion);
  bones[2].quaternion.copy(rig.Neck.quaternion).multiply(rig.Head.quaternion);
  limbPose(bones, rig, true);
  limbPose(bones, rig, false);
}

export function derbyPose(scene, actors) {
  const rig = loadRig(rigData), gait = {};
  for (const name of ['walk','run','sprint']) gait[name] = analyseGait(rig.newInstance().group,rig.clips[name]);
  const runtime = createRuntime({ scene, rig, gait, ramp:null, stride:SIM_VIEW_DATA.pose.stride, retainPoseBase:true });
  const animation = createSimulationActors(runtime,describe);
  const grip = createSimulationBallAnchor(runtime);
  return frame => {
    animation.apply(frame);
    for (const source of runtime.players) retarget(actors.get(source.id), source);
    return grip(frame);
  };
}
