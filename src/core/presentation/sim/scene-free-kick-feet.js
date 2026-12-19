import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import RESTART_DATA from '../../../data/match-sim-restarts.json';
import { forwardOf, rightOf } from '../match3d/newview/facing.js';

const pose = SIM_VIEW_DATA.pose, settings = SIM_VIEW_DATA.freeKickFeet;

export function poseFreeKickApproach(runtime, actor, { sample, frame }) {
  const restart = frame.ball.restart;
  if (!isDirectRunup(restart, sample.id)) return;
  const spot = groundSpot(restart.position), forward = forwardOf(actor);
  const distance = spot.distanceTo(actor.pos);
  const support = 1 - THREE.MathUtils.smoothstep(distance, settings.supportSetDistance, settings.approachDistance);
  plantSupportBoot(runtime, actor, { spot, weight: support });
  const contactDistance = RESTART_DATA.runup.contactDistance;
  const phase = 1 - THREE.MathUtils.smoothstep(distance, contactDistance, settings.approachDistance);
  if (phase === 0) return;
  const target = spot.addScaledVector(forward, -settings.approachClearance);
  runtime.footIK(actor, 'Right', target, phase * phase);
}

function isDirectRunup(restart, playerId) {
  if (restart?.kind !== 'freeKick' || restart.stage !== 'runup' || restart.takerId !== playerId) return false;
  return restart.input ? !restart.indirect && restart.input.action === 'shot' : restart.delivery?.kind === 'direct';
}

function groundSpot(point) { return new THREE.Vector3(point.x, pose.plantHeight, point.y); }

export function poseFreeKickFeet(runtime, actor, { contact, elapsed }) {
  if (!contact.fromPos || elapsed >= pose.ballContactSeconds) return;
  const spot = groundSpot(contact.fromPos);
  const weight = 1 - THREE.MathUtils.smoothstep(elapsed, 0, pose.ballContactSeconds);
  const support = 1 - THREE.MathUtils.smoothstep(elapsed, settings.supportHoldSeconds, pose.ballContactSeconds);
  plantSupportBoot(runtime, actor, { spot, weight: support });
  const forward = forwardOf(actor);
  const extension = THREE.MathUtils.smoothstep(elapsed, 0, settings.extensionSeconds) * settings.extensionMetres;
  const target = spot.addScaledVector(forward, extension);
  if (target.distanceTo(actor.pos) <= pose.maximumFootReachMetres) runtime.footIK(actor, 'Right', target, weight);
}

function plantSupportBoot(runtime, actor, { spot, weight }) {
  if (weight <= 0) return;
  const target = spot.clone().addScaledVector(forwardOf(actor), -settings.supportBehind).addScaledVector(rightOf(actor), -settings.supportWidth);
  // Settle the weight onto the planted leg instead of clamping an overextended leg in midair.
  actor.model.position.y -= settings.supportSettle * weight;
  actor.model.updateMatrixWorld(true);
  runtime.footIK(actor, 'Left', target, weight);
}
