import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { simulationShotProjectsInsideGoal } from './shot-trajectory.js';
import { predictSimulationBall, simulationBallSecondsToLine } from './ball-physics.js';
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
  if ((player.position.x - ball.position.x) * Math.sign(ball.velocity.x) < -clearance) return false;
  const lane = laneAt(ball, player.position.x);
  const side = Math.sign(player.position.y - lane || player.target.y - lane || 1);
  const nextLane = laneAt(ball, player.target.x);
  const clearNow = (player.position.y - lane) * side >= clearance;
  const clearTarget = (player.target.y - nextLane) * side >= clearance;
  if (clearNow && clearTarget) return false;
  // Reposition normally; a real touch or challenge still goes through the referee.
  player.target = { x: player.position.x, y: lane + side * clearance };
  player.gait = 'run';
  return true;
}

// Where the shot goes by at that distance from the goal, however it bends; behind the ball its lane goes straight on back.
function laneAt(ball, x) {
  const { position, velocity } = ball;
  if ((x - position.x) * velocity.x <= 0) return position.y + velocity.y / velocity.x * (x - position.x);
  const seconds = simulationBallSecondsToLine(ball, x);
  return Number.isFinite(seconds) ? predictSimulationBall(ball, seconds).position.y : position.y;
}
