import BALANCE from '../../data/balance.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { simulationProjectionInsideGoal, simulationShotGoalProjection } from './shot-trajectory.js';

const settings = BALANCE.finalWhistle;

export function shouldDelayFinalWhistle(simulation) {
  if (!usesCareerGameplayRules(simulation)) return false;
  if (simulation.match.phase === 'goal') return finishingGoalPresentation(simulation);
  if (!liveFinalAttack(simulation)) return false;
  const deadline = simulation.clock.totalTicks + simulation.clock.stoppedTicks;
  const elapsed = (simulation.tick - deadline) * MATCH_SIM_DATA.clock.stepSeconds;
  if (elapsed >= settings.maximumSeconds) return false;
  if (simulation.ball.shot) return continuesGoalboundShot(simulation, settings.maximumSeconds - elapsed);
  return elapsed < settings.possessionSeconds && continuesControlledChance(simulation, deadline);
}

function finishingGoalPresentation(simulation) {
  const seconds = (simulation.tick - simulation.match.phaseSinceTick) * MATCH_SIM_DATA.clock.stepSeconds;
  // Let the existing goal presentation finish; never relocate for a kickoff after time.
  return seconds < MATCH_SIM_DATA.match.goalPauseSeconds;
}

function liveFinalAttack({ match, ball, referee }) {
  return match.phase === 'playing' && !ball.restart && !referee.stoppage && ball.heldBy == null;
}

function continuesGoalboundShot(simulation, remaining) {
  const projection = simulationShotGoalProjection(simulation);
  return simulationProjectionInsideGoal(projection) && projection.seconds <= remaining + MATCH_SIM_DATA.clock.stepSeconds;
}

function continuesControlledChance(simulation, deadline) {
  const { ball } = simulation;
  const owner = simulationRuntime(simulation).byId.get(ball.ownerId ?? ball.carry?.playerId);
  const since = ball.carry?.ownerSinceTick ?? ball.ownerSinceTick;
  if (!owner || !(since < deadline) || !simulationPlayerAvailable(owner) || owner.slot === 'GK') return false;
  const team = simulation.teams.find(candidate => candidate.id === owner.teamId);
  return inShootingZone(team, owner.position) && inShootingZone(team, ball.position);
}

function inShootingZone(team, point) {
  const pitch = MATCH_SIM_DATA.pitch;
  const depth = pitch.length / 2 - point.x * team.direction;
  return depth >= 0 && depth <= pitch.penaltyDepth && Math.abs(point.y) <= settings.maximumLateral;
}
