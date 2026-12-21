import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { emitSimulationEvent } from './ball-events.js';
import { simulationPlayerAvailable } from './duel-state.js';

const settings = CAREER_SIM_DATA.statistics;
const runRoles = new Set(['depth', 'support']);
const runInstructions = new Set(['runBehind', 'overlap', 'box']);

export function observeSimulationOffBallRuns(simulation) {
  if (!usesCareerGameplayRules(simulation)) return;
  const carrierId = simulation.ball.ownerId ?? simulation.ball.carry?.playerId;
  for (const team of simulation.teams) {
    const attacking = simulation.match.phase === 'playing' && !simulation.ball.restart && !simulation.referee.stoppage
      && hasTeamBall(simulation.ball, team.id, carrierId);
    for (const player of team.players) observePlayerRun(simulation, player, { attacking, carrierId, direction: team.direction });
  }
}

function hasTeamBall(ball, teamId, carrierId) {
  return ball.teamId === teamId && (carrierId != null || ball.flight?.teamId === teamId);
}

function observePlayerRun(simulation, player, context) {
  if (!qualifiesForRun(player, context)) {
    if (player.workload.offBallRun) player.workload.offBallRun = null;
    return;
  }
  const run = continuousRun(simulation, player);
  const progress = (player.position.x - run.from.x) * context.direction;
  if (run.counted || progress < settings.runMinimumProgress) return;
  run.counted = true;
  emitSimulationEvent(simulation, { type: 'offBallRun', teamId: player.teamId, fromId: player.id, toId: player.id,
    fromPos: { ...run.from }, toPos: { ...player.position }, carrierId: context.carrierId, distance: progress, success: true });
}

function qualifiesForRun(player, { attacking, carrierId, direction }) {
  return attacking && player.id !== carrierId && player.slot !== 'GK' && simulationPlayerAvailable(player)
    && (runRoles.has(player.role) || runInstructions.has(player.instruction)) && ['run', 'sprint'].includes(player.gait)
    && player.velocity.x * direction >= settings.runMinimumForwardSpeed;
}

function continuousRun(simulation, player) {
  const previous = player.workload.offBallRun;
  const run = previous?.lastTick === simulation.tick - 1 ? previous : { from: { ...player.position }, counted: false };
  run.lastTick = simulation.tick;
  player.workload.offBallRun = run;
  return run;
}
