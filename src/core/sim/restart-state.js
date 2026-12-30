import { emitSimulationEvent } from './ball-events.js';
import { endSimulationCarry } from './dribbling.js';
import { beginSimTransition } from './simulation-phases.js';
import { pointDistance } from './geometry.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { hasDirectFreeKickView } from './free-kick-view-eligibility.js';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { lyingStill } from './ball-motion.js';

export function usesPositionedSimulationRestarts(simulation) { return simulation.clock.pauseHalfPreparation; }

export function nearestSimulationRestartPlayer(players, position) {
  return players.filter(simulationPlayerAvailable).reduce((best, player) => !best || pointDistance(player.position, position) < pointDistance(best.position, position) ? player : best, null);
}

// Whoever runs that way already is there before one who has to turn round first.
function firstAtRestart(players, position) {
  const { headStartSeconds } = RESTART_DATA.begin;
  const metresLeft = ({ position: { x, y }, velocity }) => pointDistance({ x: x + velocity.x * headStartSeconds, y: y + velocity.y * headStartSeconds }, position);
  return players.filter(simulationPlayerAvailable).toSorted((left, right) => metresLeft(left) - metresLeft(right))[0] ?? null;
}

export function nearestSimulationThrower(team, position) {
  const outfield = team.players.filter(player => player.slot !== 'GK' && !player.sentOff);
  return firstAtRestart(outfield, position) ?? outfield[0];
}

export function usesSimulationRestartSpecialist(simulation, team, restart) {
  return usesCareerGameplayRules(simulation) && (restart.kind === 'penalty' || hasDirectFreeKickView(restart, team.direction));
}

function specialistScore(player, weights) {
  return Object.entries(weights).reduce((score, [skill, weight]) => score + player.attributes[skill] * weight, 0);
}

export function selectSimulationRestartTaker(simulation, team, input) {
  if (input.kind === 'throwIn' && (!input.taker || input.taker.slot === 'GK')) return nearestSimulationThrower(team, input.position);
  const outfield = team.players.filter(player => player.slot !== 'GK');
  if (!usesSimulationRestartSpecialist(simulation, team, input)) return input.taker ?? firstAtRestart(outfield, input.position);
  if (outfield.includes(input.taker) && simulationPlayerAvailable(input.taker)) return input.taker;
  const weights = RESTART_DATA.specialists[input.kind];
  return outfield.filter(simulationPlayerAvailable).reduce((best, player) =>
    !best || specialistScore(player, weights) > specialistScore(best, weights) ? player : best, null)
    ?? nearestSimulationRestartPlayer(outfield, input.position);
}

export function beginSimulationRestart(simulation, input) {
  if (input.kind === 'corner') input = { ...input, position: insetCornerPosition(input.position) };
  const team = simulation.teams.find(team => team.id === input.teamId), ball = simulation.ball;
  const takerId = selectSimulationRestartTaker(simulation, team, input)?.id ?? null;
  const receiver = nearestSimulationRestartPlayer(team.players.filter(player => player.id !== takerId && player.slot !== 'GK'), input.position)
    ?? team.players.find(player => player.id !== takerId && !player.sentOff);
  endSimulationCarry(simulation);
  if (ball.teamId !== team.id) beginSimTransition(simulation, team.id);
  const restart = { kind: input.kind, teamId: team.id, takerId, receiverId: receiver?.id ?? takerId,
    position: { ...input.position }, sinceTick: simulation.tick, stage: 'positioning', targets: null, indirect: !!input.indirect };
  simulation.offside = null;
  Object.assign(ball, { position: { ...input.position }, ...lyingStill(),
    ownerId: null, heldBy: null, shot: null, flight: null, assist: null, carry: null, control: null,
    backpassTeamId: null, excludedId: null, teamId: team.id, restart });
  simulation.ownerDecision.selected = null;
  simulation.passing = { options: [], selected: null, requested: null, nextEvaluationTick: simulation.tick };
  for (const team of simulation.teams) for (const player of team.players) player.duel.tackle = null;
  emitSimulationEvent(simulation, { type: 'restartPosition', fromId: takerId, teamId: team.id, kind: input.kind,
    fromPos: { ...input.position }, toPos: { ...input.position }, success: true });
}

function insetCornerPosition(position) {
  const inset = RESTART_DATA.delivery.cornerInset;
  return { x: position.x - Math.sign(position.x) * inset, y: position.y - Math.sign(position.y) * inset };
}
