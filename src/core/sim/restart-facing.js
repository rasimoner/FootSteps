import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime } from './simulation-runtime.js';

// The taker looks at where he will play the ball, everybody else at the ball.
export function restartFacingTarget(simulation, player, restart) {
  if (player.id !== restart.takerId) return restart.position;
  const goal = { x: -simulation.teams.find(team => team.id !== restart.teamId).direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 };
  return restart.delivery?.target ?? (restart.kind === 'penalty' ? goal : simulationRuntime(simulation).byId.get(restart.receiverId).position);
}
