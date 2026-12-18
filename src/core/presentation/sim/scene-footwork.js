import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { ACTIONS } from '../match3d/newview/actions.js';

// A support foot fades out before its swing; releasing a full-strength IK lock caused turning jitter.
export function plantSimulationFeet(runtime, actor, seconds) {
  if (actor.act?.name === 'jab') return supportJab(runtime,actor);
  actor.jabPlant = null;
  if (!canPlantFeet(actor, seconds)) { actor.scenePlants = {}; return; }
  actor.scenePlants ??= {};
  for (const side of ['Left', 'Right']) plantFoot(runtime, actor, { side, seconds });
}

function plantFoot(runtime, actor, { side, seconds }) {
  const settings = SIM_VIEW_DATA.pose, toe = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3());
  let plant = actor.scenePlants[side];
  if (!plant && toe.y < settings.plantHeight) plant = actor.scenePlants[side] = { target: toe.clone(), heading: actor.heading, weight: 1 };
  if (!plant) return;
  const turn = Math.abs(Math.atan2(Math.sin(actor.heading - plant.heading), Math.cos(actor.heading - plant.heading)));
  if (toe.y > settings.releaseHeight || toe.distanceTo(plant.target) > settings.maximumPlantDrift || turn > settings.plantTurnLimitRadians) plant.releasing = true;
  if (plant.releasing) plant.weight = Math.max(0, plant.weight - seconds / settings.plantFadeSeconds);
  if (plant.weight > 0) runtime.footIK(actor, side, plant.target, plant.weight);
  else delete actor.scenePlants[side];
}

function canPlantFeet(actor, seconds) {
  if (actor.keeper || actor.motion || actor.act && ACTIONS[actor.act.name].mask === 'all') return false;
  return actor.vel.length() >= SIM_VIEW_DATA.pose.minimumPlantSpeed && seconds <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds;
}

function supportJab(runtime,actor) {
  actor.scenePlants = {};
  const phase = (actor.scenePoseTime-actor.act.t0)/ACTIONS.jab.dur;
  if (phase < .18 || phase > .84) return;
  const toe = actor.bones.LeftToeBase.getWorldPosition(new THREE.Vector3());
  if (actor.jabPlant?.start !== actor.act.t0) {
    actor.jabPlant = { start:actor.act.t0, target:toe.clone().setY(SIM_VIEW_DATA.pose.plantHeight) };
  }
  const weight = THREE.MathUtils.smoothstep(phase,.18,.32) * (1-THREE.MathUtils.smoothstep(phase,.68,.84));
  const reach = SIM_VIEW_DATA.pose.maximumPlantDrift;
  const release = THREE.MathUtils.smoothstep(toe.distanceTo(actor.jabPlant.target),reach,reach*1.5);
  runtime.footIK(actor,'Left',actor.jabPlant.target,weight*(1-release));
  const boot = actor.bones.RightToeBase.getWorldPosition(new THREE.Vector3());
  const extension = Math.max(0,1-Math.abs(phase-ACTIONS.jab.contact)*6);
  runtime.footIK(actor,'Right',boot.setY(SIM_VIEW_DATA.pose.plantHeight),extension);
}
