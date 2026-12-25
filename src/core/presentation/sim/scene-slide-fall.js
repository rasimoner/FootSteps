import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { ACTIONS, footClearance } from '../match3d/newview/actions.js';

const supportBones = ['LeftLeg', 'RightLeg', 'LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm', 'Hips', 'Spine2'];
const sample = new THREE.Vector3();

export function settleSlideVictimFall(actor, time) {
  if (!['slideFall', 'slideFallOpposite'].includes(actor.act?.name)) { actor.sceneSlideFall = null; return; }
  const { model, bones, heading, act } = actor;
  if (actor.sceneSlideFall?.time !== act.t0) actor.sceneSlideFall = { time: act.t0, heading };
  const progress = (time - act.t0) / ACTIONS[act.name].dur;
  const weight = fallSupportWeight(progress);
  orientSlideFall(actor, progress, weight);
  model.updateMatrixWorld(true);
  const floor = Math.min(footClearance(bones), ...supportBones.map(name => bones[name].getWorldPosition(sample).y));
  const correction = SIM_VIEW_DATA.slideReaction.groundClearance - floor;
  model.position.y += Math.max(correction * weight, -floor);
}

function orientSlideFall(actor, progress, support) {
  const { heading, model } = actor, settings = SIM_VIEW_DATA.slideReaction;
  model.rotation.reorder('YXZ');
  const tilt = phaseWeight(progress, settings.bodyTiltTiming), angle = actor.sceneSlideFall.heading - heading;
  const yaw = heading + Math.atan2(Math.sin(angle), Math.cos(angle)) * support;
  const side = actor.act.name === 'slideFallOpposite' ? -1 : 1;
  const roll = model.rotation.z * (1 - support) + side * settings.sideTilt * tilt;
  model.rotation.set(settings.forwardTilt * tilt, yaw, roll, 'YXZ');
}

function fallSupportWeight(progress) { return phaseWeight(progress, SIM_VIEW_DATA.slideReaction.plantWeight); }

function phaseWeight(progress, [start, full, release, end]) {
  return THREE.MathUtils.smoothstep(progress, start, full) * (1 - THREE.MathUtils.smoothstep(progress, release, end));
}
