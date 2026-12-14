import SANTRA_DEMO from '../../../data/santra-demo.json';
import { transferFootballerPose } from './footballer-pose.js';
import rigData from '../../../assets/models/footballer-rig.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { loadRig } from '../match3d/newview/rig.js';
import { createRuntime, analyseGait } from '../match3d/newview/runtime.js';
import { createSimulationActors } from '../sim/scene-actors.js';
import { createSimulationBallAnchor } from '../sim/scene-grip.js';
import { simulationSceneKit } from '../sim/scene-kits.js';

function describe(player) {
  const home = player.teamId === 'home', side = home ? 'user' : 'opp';
  const colors = SANTRA_DEMO.kits[player.teamId];
  return { key:player.id, id:player.id, no:player.number, side, role:player.slot,
    keeper:player.slot === 'GK', kit:simulationSceneKit(colors,{ ...player, teamId:side }) };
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
  transferFootballerPose(bones, rig);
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
