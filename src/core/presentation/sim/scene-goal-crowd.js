import { Vector3 } from 'three';
import { scoringCrowdSide } from '../crowd/reaction.js';
import { stands } from '../crowd/terraces.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const settings = SIM_VIEW_DATA.atmosphere.goalCrowdCamera;
const bowl = stands('stadium');

// The supporters of whoever has scored, `progress` being how much of the shot is over. Null for a side nobody is there for.
export function goalCrowdView(frame, { goal, userHome, aspect, progress }) {
  const side = scoringCrowdSide(frame, goal, userHome);
  if (!side) return null;
  const end = goal.toPos.x < 0 ? 1 : 2, stand = bowl[side === 'away' ? bowl[0].visitors.side : end];
  return frameSupporters(stand, { side, aspect, progress });
}

function frameSupporters(stand, { side, aspect, progress }) {
  const across = new Vector3(Math.cos(stand.yaw), 0, -Math.sin(stand.yaw));
  const inward = new Vector3(Math.sin(stand.yaw), 0, Math.cos(stand.yaw));
  const offset = side === 'away' ? -stand.visitors.from - settings.visitorInset : settings.homeOffset;
  const depth = stand.offset + SIM_VIEW_DATA.crowd.rowDepth * settings.row;
  const look = across.clone().multiplyScalar(offset).addScaledVector(inward, -depth);
  look.y = SIM_VIEW_DATA.crowd.platform + stand.rise * settings.row + settings.headHeight;
  const position = look.clone().addScaledVector(inward, settings.distance - progress * settings.pushIn)
    .addScaledVector(across, settings.slide * (progress - .5));
  position.y += settings.cameraRise;
  return { side, position, look, fov: aspect < settings.portraitAspect ? settings.portraitFov : settings.landscapeFov };
}
