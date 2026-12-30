import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { sizeOf } from '../match3d/newview/rig.js';
import { ballInGlove, ballInGloves } from './glove-on-ball.js';
import { throwingShare, THROWING_HAND } from './scene-keeper-throw.js';

/* heldBy is authoritative possession. Its metric anchor stays in the engine; only the mesh uses the rig grip. What the hands let go of goes over
   to where the match has it, and what they take off the grass comes to them: it never jumps. */
export function createSimulationBallAnchor(runtime) {
  let previous = null, change = null;
  return frame => {
    const elapsed = frame.physicsTime - (previous?.time ?? frame.physicsTime);
    if (elapsed < 0 || elapsed > SIM_VIEW_DATA.pose.maximumAnimationGapSeconds) previous = change = null;
    const grip = simulationGripPoint(runtime, frame);
    change = changeOfHands(change, { previous, grip, frame });
    const position = movedOver(change, { to: grip ?? new THREE.Vector3().copy(frame.ball.position), time: frame.physicsTime });
    previous = { time: frame.physicsTime, position: position.clone(), held: !!grip };
    return position;
  };
}

function changeOfHands(change, { previous, grip, frame }) {
  if (previous && previous.held !== !!grip) return begunChange(previous, { grip, frame });
  return frame.ball.keeperPunt?.dropPoint ? null : change;
}

function begunChange({ position }, { grip, frame: { physicsTime: time, ball } }) {
  const { gripReleaseSeconds, pickUp } = SIM_VIEW_DATA.pose, isThrow = ball.restart?.kind === 'throwIn';
  if (grip ? !isThrow : ball.keeperPunt?.dropPoint) return null;
  return { time, from: position.clone(), seconds: grip ? pickUp.graspSeconds : gripReleaseSeconds };
}

const movedOver = (change, { to, time }) => change ? change.from.clone().lerp(to, THREE.MathUtils.smoothstep(time - change.time, 0, change.seconds)) : to;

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
