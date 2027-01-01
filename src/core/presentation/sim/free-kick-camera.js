import { Vector3 } from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { freeKickAimMetres } from '../../sim/free-kick-path.js';
import { hasDirectFreeKickView } from '../../sim/free-kick-view-eligibility.js';

const settings = SIM_VIEW_DATA.freeKickCamera;

export function manualFreeKickCameraShot(frame, { teamId, aspect, waiting, aim = 0 }) {
  const restart = frame.ball.restart;
  if (restart?.teamId !== teamId || (!waiting && (!restart.input || restart.isQuick))) return null;
  const taker = frame.players.find(player => player.id === restart.takerId);
  if (!taker || !hasDirectFreeKickView(restart, taker.direction)) return null;
  const spot = new Vector3(restart.position.x, 0, restart.position.y);
  const target = new Vector3(taker.direction * MATCH_SIM_DATA.pitch.length / 2, 0, taker.direction * restartAim(restart, aim));
  const bearing = new Vector3().subVectors(target, spot).normalize();
  const shoulder = new Vector3(-bearing.z, 0, bearing.x);
  const position = spot.clone().addScaledVector(bearing, -settings.back).addScaledVector(shoulder, settings.shoulderOffset).setY(settings.height);
  const look = target.clone().setY(settings.focusHeight);
  return { position, look, fov: aspect < settings.portraitAspect ? settings.portraitFov : settings.fov, returnSeconds: settings.returnSeconds };
}

function restartAim(restart, aim) {
  return freeKickAimMetres(restart.input?.freeKickControl?.aim ?? aim);
}
