import { Vector3 } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { alignRenderedGoalPalms, cradleGoalBall } from './goal-ball-cradle.js';
import { footClearance } from '../match3d/newview/actions.js';

const tune = SIM_VIEW_DATA.goalCelebration;

export function goalPlayerCamera(shot, aspect) {
  const camera = tune.camera;
  if (shot.corner) return cornerCamera(shot, aspect);
  if (shot.kind === 'retrieve') return retrieveCamera(shot, aspect);
  const eye = shot.focus.clone().addScaledVector(shot.facing, camera.distance);
  eye.addScaledVector(new Vector3(shot.facing.z, 0, -shot.facing.x), camera.right);
  eye.y = camera.height;
  const look = shot.focus.clone().addScaledVector(shot.facing, camera.lead).setY(camera.targetHeight);
  return { position: eye, look, fov: aspect < SIM_VIEW_DATA.replay.camera.tallAspect ? camera.tallFov : camera.wideFov };
}

function cornerCamera(shot, aspect) {
  const { corner, camera } = tune;
  const eye = shot.focus.clone().add(new Vector3(-shot.side * corner.cameraDeep, camera.height, Math.sign(shot.corner.z) * corner.cameraAlongTouchline));
  const look = shot.focus.clone().lerp(shot.corner, corner.flagFocus).setY(camera.targetHeight);
  return { position: eye, look, fov: aspect < SIM_VIEW_DATA.replay.camera.tallAspect ? camera.tallFov : camera.wideFov };
}

function retrieveCamera(shot, aspect) {
  const { camera, retrieve } = tune;
  const acrossNet = Math.sign(shot.focus.z) || shot.side;
  const eye = shot.focus.clone().add(new Vector3(-shot.side * retrieve.cameraInside, camera.height, acrossNet * retrieve.cameraSide));
  const look = shot.focus.clone().setY(camera.targetHeight);
  return { position: eye, look, fov: aspect < SIM_VIEW_DATA.replay.camera.tallAspect ? camera.tallFov : camera.wideFov };
}

export function presentGoalBall(shot, stage) {
  if (!shot?.grip) return;
  const actor = stage.runtime.players.find(player => player.id === shot.grip.id && !player.offPitch);
  if (!actor) return;
  const centre = cradleGoalBall(actor, stage.ball.position, shot.grip);
  actor.syncBody?.(actor);
  alignRenderedGoalPalms(actor, centre, shot.grip.weight);
  stage.ball.position.copy(centre);
  stage.shadow.position.x = centre.x;
  stage.shadow.position.z = centre.z;
}

export function groundGoalCelebration(actor, cue) {
  if (cue?.action === 'carryGoalBall' || cue?.action === 'scoopGoalBall') {
    actor.model.updateMatrixWorld(true);
    actor.model.position.y -= footClearance(actor.bones);
  } else groundCelebrationSlide(actor, cue?.onKnees);
}

function groundCelebrationSlide(actor, strength) {
  if (!strength) return;
  actor.model.updateMatrixWorld(true);
  const point = new Vector3();
  const knees = ['LeftLeg', 'RightLeg'].map(name => actor.bones[name].getWorldPosition(point).y);
  const kneeClearance = Math.min(...knees) - tune.kneeClearance;
  actor.model.position.y -= Math.min(kneeClearance, footClearance(actor.bones)) * strength;
}
