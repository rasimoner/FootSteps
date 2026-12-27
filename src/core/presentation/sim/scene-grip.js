import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { ballInGlove, ballInGloves } from './glove-on-ball.js';
import { throwingShare, THROWING_HAND } from './scene-keeper-throw.js';

// heldBy is authoritative possession. Its metric anchor stays in the engine; only the mesh uses the rig grip.
export function createSimulationBallAnchor(runtime) {
  let previous = null, release = null;
  return frame => {
    const elapsed = frame.physicsTime - (previous?.time ?? frame.physicsTime);
    if (elapsed < 0 || elapsed > SIM_VIEW_DATA.pose.maximumAnimationGapSeconds) { previous = null; release = null; }
    const grip = simulationGripPoint(runtime, frame);
    let position = grip ?? new THREE.Vector3().copy(frame.ball.position);
    if (hasDirectBallAnchor(grip, frame)) release = null;
    else if (previous?.held) release = { time: frame.physicsTime, from: previous.position.clone() };
    if (release) position = release.from.clone().lerp(position,
      THREE.MathUtils.smoothstep(frame.physicsTime - release.time, 0, SIM_VIEW_DATA.pose.gripReleaseSeconds));
    previous = { time: frame.physicsTime, position: position.clone(), held: !!grip };
    return position;
  };
}

export function simulationGripPoint(runtime, frame) {
  const { heldBy } = frame.ball;
  if (heldBy == null) return null;
  const actor = runtime?.players.find(player => player.id === heldBy && !player.offPitch);
  if (!actor) return null;
  if (actor.sceneSaves) return ballInGloves(actor).lerp(ballInGlove(actor, THROWING_HAND), throwingShare(frame, heldBy));
  return actor.bones.LeftHand.getWorldPosition(new THREE.Vector3())
    .add(actor.bones.RightHand.getWorldPosition(new THREE.Vector3())).multiplyScalar(.5);
}

export function simulationKeeperGrip(actor) {
  const settings = SIM_VIEW_DATA.pose, size = sizeOf(actor);
  const point = name => actor.bones[name].getWorldPosition(new THREE.Vector3());
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(actor.bones.Spine2.getWorldQuaternion(new THREE.Quaternion()));
  const up = point('Head').sub(point('Hips')).normalize();
  const grip = point('Spine2').addScaledVector(forward, settings.gripForwardMetres * size).addScaledVector(up, -settings.gripDownMetres * size);
  grip.y = Math.max(grip.y, settings.gripGroundClearance + settings.gloveOffsetMetres);
  return grip;
}

function hasDirectBallAnchor(grip, frame) { return grip || frame.ball.keeperPunt?.dropPoint; }
