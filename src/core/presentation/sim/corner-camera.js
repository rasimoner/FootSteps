import { Vector3 } from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { lookPastTheBall } from './look-past-the-ball.js';

const settings = SIM_VIEW_DATA.cornerCamera;

/* At a corner of his own the player stands behind the ball and has the goal and the area before him. The man who takes it waits to the pitch side of the ball and
   the flag to the other, so neither hides it. */
export function manualCornerCameraShot(frame, { teamId, aspect, waiting }) {
  const restart = frame.ball.restart;
  if (restart?.kind !== 'corner' || restart.teamId !== teamId || !waiting && !restart.isAsked && !restart.input) return null;
  const taker = frame.players.find(player => player.id === restart.takerId);
  if (!taker) return null;
  const ball = new Vector3(restart.position.x, 0, restart.position.y), target = new Vector3(taker.direction * (MATCH_SIM_DATA.pitch.length / 2 - settings.focusFromLine), 0, 0);
  const bearing = new Vector3().subVectors(target, ball).normalize(), position = ball.clone().addScaledVector(bearing, -settings.back).setY(settings.height);
  const framing = aspect < settings.portraitAspect ? settings.portrait : settings.landscape;
  return { position, look: lookPastTheBall(framing, { position, ball, target }), fov: framing.fov, returnSeconds: settings.returnSeconds };
}
