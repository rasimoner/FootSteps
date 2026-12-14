import { Vector3 } from 'three';
import { scoringCrowdSide } from '../crowd/reaction.js';
import { stands } from '../crowd/terraces.js';
import { observedSimulationGoal } from './scene-atmosphere.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const settings = SIM_VIEW_DATA.atmosphere.goalCrowdCamera;
const bowl = stands('stadium');

export function goalCrowdShot(frame, { userHome, aspect }) {
  if (frame.phase !== 'goal') return null;
  const goal = observedSimulationGoal(frame);
  const elapsed = frame.physicsTime - goal?.time;
  if (!goal || elapsed < settings.startSeconds || elapsed >= settings.endSeconds) return null;
  const side = scoringCrowdSide(frame, goal, userHome);
  if (!side) return null;
  const end = goal.toPos?.x < 0 ? 1 : 2;
  const stand = bowl[side === 'away' ? bowl[0].visitors.side : end];
  return frameSupporters(stand, { side, aspect, elapsed });
}

function frameSupporters(stand, { side, aspect, elapsed }) {
  const across = new Vector3(Math.cos(stand.yaw), 0, -Math.sin(stand.yaw));
  const inward = new Vector3(Math.sin(stand.yaw), 0, Math.cos(stand.yaw));
  const offset = side === 'away' ? -stand.visitors.from - settings.visitorInset : settings.homeOffset;
  const depth = stand.offset + SIM_VIEW_DATA.crowd.rowDepth * settings.row;
  const look = across.clone().multiplyScalar(offset).addScaledVector(inward, -depth);
  look.y = SIM_VIEW_DATA.crowd.platform + stand.rise * settings.row + settings.headHeight;
  const progress = (elapsed - settings.startSeconds) / (settings.endSeconds - settings.startSeconds);
  const position = look.clone().addScaledVector(inward, settings.distance - progress * settings.pushIn)
    .addScaledVector(across, settings.slide * (progress - .5));
  position.y += settings.cameraRise;
  return { side, position, look, fov: aspect < settings.portraitAspect ? settings.portraitFov : settings.landscapeFov };
}
