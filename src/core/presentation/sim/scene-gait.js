import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { ACTIONS } from '../match3d/newview/actions.js';
import { refreshLegs } from '../match3d/newview/body-matrices.js';

// Blend recorded limb samples before foot planting; IK corrections never feed the next gait sample.
export function blendSimulationGait(actor, seconds) {
  const settings = SIM_VIEW_DATA.pose;
  const weight = 1 - Math.exp(-seconds / settings.gaitBlendSeconds), active = runsOn(actor, seconds);
  actor.sceneGaitPose ??= {};
  for (const name of settings.gaitBones) {
    const bone = actor.bones[name], previous = actor.sceneGaitPose[name];
    if (active && previous) bone.quaternion.copy(previous.clone().slerp(bone.quaternion, weight));
    actor.sceneGaitPose[name] ??= bone.quaternion.clone();
    actor.sceneGaitPose[name].copy(bone.quaternion);
  }
  refreshLegs(actor);
}

// Goes on with the run of the last picture, and not with one that is played the other way from here on.
function runsOn(actor, seconds) {
  const { act, gait, sceneTurnsBack } = actor, fullBodyAction = act && ACTIONS[act.name].mask === 'all';
  actor.sceneTurnsBack = gait?.turnsBack;
  return !actor.keeper && !fullBodyAction && !actor.motion && seconds <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds && sceneTurnsBack === gait?.turnsBack;
}
