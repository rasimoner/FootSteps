import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';

const settings = SIM_VIEW_DATA.replay.camera;
export const REPLAY_CAMERA_MODES = Object.freeze(['broadcast', 'player', 'goal']);

export function poseRecordedReplayCamera(camera, context) {
  if (context.view === 'player') return posePlayerView(camera, context);
  if (context.view === 'goal') return poseGoalView(camera, context);
  return poseBroadcastView(camera, context);
}

function posePlayerView(camera, { star, ball, aspect, direction = 1, rotation }) {
  const view = settings.player, tall = aspect < settings.tallAspect;
  const gap = Math.hypot(ball.x - star.x, ball.z - star.z);
  const target = star.clone().lerp(ball, view.follow).setY(view.lookHeight + ball.y * view.lift);
  const forward = replayPlayerForward(rotation, direction);
  const shoulder = new THREE.Vector3(forward.z, 0, -forward.x);
  camera.position.copy(star).addScaledVector(forward, -(view.back + gap * view.backPull))
    .addScaledVector(shoulder, view.shoulder).setY(view.height + gap * view.heightPull);
  setReplayLens(camera, target, { aspect, fov: tall ? view.tallFov : view.wideFov });
}

function replayPlayerForward(rotation, direction) {
  if (!rotation) return new THREE.Vector3(direction, 0, 0);
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(rotation).setY(0);
  return forward.lengthSq() > Number.EPSILON ? forward.normalize() : new THREE.Vector3(direction, 0, 0);
}

function poseGoalView(camera, { ball, aspect, direction = 1 }) {
  const view = settings.goal, tall = aspect < settings.tallAspect;
  const line = direction * MATCH_SIM_DATA.pitch.length / 2;
  const depth = Math.min(view.maximumLookDepth, Math.max(view.minimumLookDepth, Math.abs(line - ball.x) * view.depthFollow));
  const width = THREE.MathUtils.clamp(ball.z * view.lateralFollow, -view.maximumLateral, view.maximumLateral);
  camera.position.set(line + direction * view.back, view.height, direction * view.offset);
  const target = new THREE.Vector3(line - direction * depth, view.lookHeight, width);
  setReplayLens(camera, target, { aspect, fov: tall ? view.tallFov : view.wideFov });
}

function setReplayLens(camera, target, { aspect, fov }) {
  camera.aspect = aspect;
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
}

function poseBroadcastView(camera, { star, ball, aspect }) {
  const settings = SIM_VIEW_DATA.replay.camera, tall = aspect < settings.tallAspect;
  const up = Math.max(0, ball.y - SIM_VIEW_DATA.replay.ballRadius), separation = Math.hypot(ball.x - star.x, ball.z - star.z);
  const pull = Math.max(1 + Math.min(settings.maximumAirPull, up * settings.airPull),
    (separation * (tall ? settings.tallSeparation : settings.wideSeparation) + settings.margin) / settings.span);
  const weight = separation > settings.separationThreshold ? settings.farBallWeight : settings.nearBallWeight + Math.min(settings.maximumBallWeight, up * settings.ballHeightWeight);
  star.lerp(ball.clone().setY(0), weight);
  camera.position.copy(star).add(new THREE.Vector3(settings.x * pull, (tall ? settings.tallHeight : settings.wideHeight) * pull, (tall ? settings.tallDepth : settings.wideDepth) * pull));
  camera.fov = tall ? settings.tallFov : settings.wideFov;
  camera.aspect = aspect; camera.updateProjectionMatrix();
  camera.lookAt(star.setY(settings.lookHeight + Math.min(settings.maximumLookLift, up * settings.lookLift)));
}
