import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { boneOffset } from '../match3d/newview/rig.js';
import { hipAboveReach } from '../match3d/newview/standing-foot.js';
import { ACTIONS } from '../match3d/newview/actions.js';

const up = new THREE.Vector3(0, 1, 0);

// A support foot fades out before its swing; releasing a full-strength IK lock caused turning jitter.
export function plantSimulationFeet(runtime, actor, seconds) {
  if (!canPlantFeet(actor, seconds)) { actor.scenePlants = {}; return; }
  actor.scenePlants ??= {};
  // A player who comes to a stop lets go of the grass as softly as one who runs on.
  const stepping = actor.vel.length() >= SIM_VIEW_DATA.pose.minimumPlantSpeed;
  for (const side of ['Left', 'Right']) plantFoot(runtime, actor, { side, seconds, stepping });
}

function plantFoot(runtime, actor, { side, seconds, stepping }) {
  const settings = SIM_VIEW_DATA.pose, toe = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3());
  let plant = actor.scenePlants[side];
  if (!plant && stepping && toe.y < settings.plantHeight) plant = actor.scenePlants[side] = { target: toe.clone(), heading: actor.heading, weight: 1 };
  if (!plant) return;
  if (!stepping || losesGrip(actor, plant, toe) || leftBehind(actor, side, plant)) plant.releasing = true;
  if (plant.releasing) plant.weight = Math.max(0, plant.weight - seconds / settings.plantFadeSeconds);
  else settleOnGrass(plant, seconds);
  if (plant.weight > 0) runtime.footIK(actor, side, plant.target, plant.weight);
  else delete actor.scenePlants[side];
}

// A step is noticed while the boot is still above the grass or already in it: it keeps its spot and settles on top.
function settleOnGrass({ target }, seconds) {
  const { standingHeight, stepSettleMetresPerSecond } = SIM_VIEW_DATA.pose, pace = stepSettleMetresPerSecond * seconds;
  target.y = THREE.MathUtils.clamp(standingHeight, target.y - pace, target.y + pace);
}

// At full stretch the boot would hang flat in the air behind him instead of rolling off the grass.
function leftBehind(actor, side, { target }) {
  const ankle = target.clone().sub(boneOffset(actor, `${side}ToeBase`).applyAxisAngle(up, actor.heading));
  return hipAboveReach(actor, { side, ankle }) > SIM_VIEW_DATA.pose.maximumPlantStretchMetres;
}

function losesGrip(actor, plant, toe) {
  const { releaseHeight, maximumPlantDrift, plantTurnLimitRadians } = SIM_VIEW_DATA.pose;
  const turn = Math.abs(Math.atan2(Math.sin(actor.heading - plant.heading), Math.cos(actor.heading - plant.heading)));
  return toe.y > releaseHeight || !plant.outOfStrike && toe.distanceTo(plant.target) > maximumPlantDrift || turn > plantTurnLimitRadians;
}

function canPlantFeet(actor, seconds) {
  if (actor.keeper || actor.motion || actor.act && ACTIONS[actor.act.name].mask === 'all') return false;
  return seconds <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds;
}
