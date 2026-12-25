import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import RESTART_DATA from '../../../data/match-sim-restarts.json';
import { forwardOf, rightOf } from '../match3d/newview/facing.js';
import { claimBoot } from './scene-boot-claims.js';
import { keepOffGrass, standOnGrass } from './scene-boot.js';

const pose = SIM_VIEW_DATA.pose, settings = SIM_VIEW_DATA.restartFeet;

/* Every kick at a ball that lies still: with a run-up both boots get to their places on the way there; without one he
   is over the ball already and kicks from where he stands. */
export function poseRestartApproach(runtime, actor, { sample, frame }) {
  const { restart } = frame.ball;
  if (!isKickedBy(restart, sample.id)) return;
  const spot = groundSpot(restart.position);
  if (restart.stage === 'runup') poseRunup(runtime, actor, spot);
  else {
    actor.sceneRestartStand = { ball: spot, spot: actor.sceneBoots?.Left.clone() ?? actor.bones.LeftToeBase.getWorldPosition(new THREE.Vector3()), down: true, waiting: true };
    stepToBall(runtime, actor, { spot, frame });
  }
}

// During the last moment before it, the boot he will kick with is lifted to the ball.
function stepToBall(runtime, actor, { spot, frame: { contacts, physicsTime } }) {
  const kick = contacts.findLast(contact => contact.restartKind && contact.fromId === actor.id && contact.time > physicsTime);
  const way = kick ? 1 - (kick.time - physicsTime) / settings.stepSeconds : 0;
  if (way <= 0) return;
  claimBoot(actor, 'Right', way);
  runtime.footIK(actor, 'Right', spot.clone().setY(spot.y + settings.stepLift * Math.sin(Math.PI * way)), way);
}

const isKickedBy = (restart, playerId) => restart?.takerId === playerId && restart.kind !== 'throwIn';

function poseRunup(runtime, actor, spot) {
  if (actor.sceneRestartStand?.waiting) actor.sceneRestartStand = null;
  const forward = forwardOf(actor), distance = spot.distanceTo(actor.pos);
  const support = 1 - THREE.MathUtils.smoothstep(distance, settings.supportSetDistance, settings.approachDistance);
  plantSupportBoot(runtime, actor, { spot, weight: support });
  const phase = 1 - THREE.MathUtils.smoothstep(distance, RESTART_DATA.runup.contactDistance, settings.approachDistance);
  if (phase === 0) return;
  const target = spot.addScaledVector(forward, -settings.approachClearance);
  claimBoot(actor, 'Right', phase * phase);
  runtime.footIK(actor, 'Right', target, phase * phase);
}

function groundSpot(point) { return new THREE.Vector3(point.x, pose.plantHeight, point.y); }

export function poseRestartFeet(runtime, actor, { contact, elapsed }) {
  if (!contact.fromPos || elapsed >= pose.ballContactSeconds) return;
  const spot = groundSpot(contact.fromPos);
  const weight = 1 - THREE.MathUtils.smoothstep(elapsed, 0, pose.ballContactSeconds);
  const support = 1 - THREE.MathUtils.smoothstep(elapsed, settings.supportHoldSeconds, pose.ballContactSeconds);
  plantSupportBoot(runtime, actor, { spot, weight: support });
  const forward = forwardOf(actor);
  const extension = THREE.MathUtils.smoothstep(elapsed, 0, settings.extensionSeconds) * settings.extensionMetres;
  const target = spot.addScaledVector(forward, extension);
  if (target.distanceTo(actor.pos) > pose.maximumFootReachMetres) return;
  claimBoot(actor, 'Right', weight);
  runtime.footIK(actor, 'Right', target, weight);
}

function plantSupportBoot(runtime, actor, { spot, weight }) {
  if (weight <= 0) return;
  claimBoot(actor, 'Left', weight);
  standOnGrass(runtime, actor, { side: 'Left', spot: besideBall(actor, spot, weight), weight });
  keepOffGrass(runtime, actor, 'Left');
}

// He still turns into the kick over the boot that has come down: from then on it stays where it is.
function besideBall(actor, ball, weight) {
  const { sceneRestartStand: last } = actor;
  if (last?.down && last.ball.equals(ball)) return last.spot;
  const spot = ball.clone().addScaledVector(forwardOf(actor), -settings.supportBehind).addScaledVector(rightOf(actor), -settings.supportWidth);
  actor.sceneRestartStand = { ball: ball.clone(), spot, down: weight === 1 };
  return spot;
}
