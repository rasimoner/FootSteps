import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { simulationShotProjectsInsideGoal } from './shot-trajectory.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

export function clearSimulationShotLane(simulation, control) {
  if (!usesCareerGameplayRules(simulation) || !canAvoidShot(simulation)) return;
  const { ball } = simulation, runtime = simulationRuntime(simulation);
  const manualId = control?.playerId;
  const team = simulation.teams.find(candidate => candidate.id === ball.shot.teamId);
  for (const player of team.players) {
    if (player.id !== manualId) clearRunner(runtime, ball, player);
  }
  return { teamId: team.id, manualId };
}

function clearRunner(runtime, ball, player) {
  if (!simulationPlayerAvailable(player)) return;
  if (steerAwayFromShot(player, ball)) {
    runtime.chaseTicks.delete(player.id);
    if (player.role === 'recover') player.role = 'support';
  }
}

function canAvoidShot(simulation) {
  const { ball } = simulation, shot = ball.shot;
  return shot && !shot.saved && !shot.rebound && simulationShotProjectsInsideGoal(simulation, ball);
}

function steerAwayFromShot(player, ball) {
  const clearance = RESTART_DATA.offside.challengeDistance + MATCH_SIM_DATA.shooting.blockRadius;
  const slope = ball.velocity.y / ball.velocity.x;
  const fromBall = player.position.x - ball.position.x;
  if (fromBall * Math.sign(ball.velocity.x) < -clearance) return false;
  const lane = ball.position.y + slope * fromBall;
  const side = Math.sign(player.position.y - lane || player.target.y - lane || 1);
  const nextLane = lane + slope * (player.target.x - player.position.x);
  const clearNow = (player.position.y - lane) * side >= clearance;
  const clearTarget = (player.target.y - nextLane) * side >= clearance;
  if (clearNow && clearTarget) return false;
  // Reposition normally; a real touch or challenge still goes through the referee.
  player.target = { x: player.position.x, y: lane + side * clearance };
  player.gait = 'run';
  return true;
}
