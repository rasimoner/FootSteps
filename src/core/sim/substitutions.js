import { endSimulationCarry } from './dribbling.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { createSimulationPlayer } from './simulation-state.js';
import { validateSimulationReplacement } from './validation.js';
import { emitSimulationEvent } from './ball-events.js';
import { invalidateSimulationRuntime } from './simulation-runtime.js';
import { usesSimulationRestartSpecialist } from './restart-state.js';
import { invalidateSimulationPlanning } from './off-ball-roles.js';
import { lyingStill } from './ball-motion.js';

export function requestSimulationSubstitution(simulation, command) {
  const team = simulation.teams.find(candidate => candidate.id === command.teamId);
  const outgoing = findOutgoingPlayer(simulation, command);
  if (!team || !outgoing) throw new TypeError('Unknown substitution team or player.');
  validateSubstitution(simulation, { team, outgoing, command });
  const pending = { ...structuredClone(command), slot: command.slot ?? outgoing.slot, requestedTick: simulation.tick };
  simulation.commands.substitutions.push(pending);
  emitSimulationEvent(simulation, { type: 'substitutionRequested', tick: simulation.tick, teamId: team.id, fromId: outgoing.id, toId: command.player.id, success: true });
}

// Until a stoppage makes it, a change can be taken back.
export function withdrawSimulationSubstitution(simulation, { teamId, outId }) {
  const waiting = simulation.commands.substitutions, index = waiting.findIndex(command => command.teamId === teamId && command.outId === outId);
  if (index < 0) throw new TypeError('No substitution to withdraw.');
  const [{ player }] = waiting.splice(index, 1);
  emitSimulationEvent(simulation, { type: 'substitutionWithdrawn', teamId, fromId: outId, toId: player.id, success: true });
}

function findOutgoingPlayer(simulation, command) {
  return [...simulation.teams.flatMap(team => team.players), ...simulation.departed]
    .find(player => player.id === command.outId && player.teamId === command.teamId && !player.replaced);
}

function validateSubstitution(simulation, { team, outgoing, command }) {
  if (outgoing.sentOff) throw new TypeError('A sent-off player cannot be substituted.');
  validateSimulationReplacement(command.player);
  const players = [...simulation.teams.flatMap(candidate => candidate.players), ...simulation.departed];
  if (players.some(player => player.id === command.player.id)) throw new TypeError('A substitute must be a new player.');
  if (simulation.commands.substitutions.some(pending => pending.outId === outgoing.id || pending.player.id === command.player.id)) throw new TypeError('Substitution already pending.');
  const slot = command.slot ?? outgoing.slot;
  if (!MATCH_SIM_DATA.formations[team.formation].some(anchor => anchor.slot === slot)) throw new TypeError('Unknown substitution slot.');
  if (team.players.some(player => player.id !== outgoing.id && player.slot === slot)) throw new TypeError('Substitution slot is occupied.');
}

export function applySimulationCommands(simulation) {
  if (!simulationFootballStopped(simulation)) return;
  const pending = simulation.commands.substitutions.splice(0);
  for (const command of pending) applySubstitution(simulation, command);
}

export function simulationFootballStopped(simulation) {
  return simulation.match.phase !== 'playing' || !!simulation.referee.stoppage || !!simulation.ball.restart;
}

function applySubstitution(simulation, command) {
  const team = simulation.teams.find(candidate => candidate.id === command.teamId);
  const outgoing = findOutgoingPlayer(simulation, command);
  if (outgoing.sentOff) { emitSimulationEvent(simulation, { type: 'substitutionCancelled', fromId: outgoing.id, success: false }); return; }
  const incoming = createSimulationPlayer({ ...command.player, teamId: team.id, slot: command.slot }, MATCH_SIM_DATA.formations[team.formation]);
  if (command.player.instruction != null) incoming.instruction = command.player.instruction;
  copySubstitutionSlot(incoming, outgoing);
  replaceTeamPlayer(simulation, { team, outgoing, incoming });
  invalidateSimulationRuntime(simulation);
  invalidateSimulationPlanning(team);
  repairSubstitutionRestart(simulation, { outgoing, incoming });
  releaseReplacedBallOwner(simulation, outgoing);
  cancelPassToReplacedPlayer(simulation, outgoing);
  emitSimulationEvent(simulation, { type: 'substitution', tick: simulation.tick, teamId: team.id, fromId: outgoing.id, toId: incoming.id, slot: incoming.slot, success: true });
}

// Substitutions happen during a stoppage; a departing owner cannot remain in the live roster.
function releaseReplacedBallOwner(simulation, outgoing) {
  const ball = simulation.ball;
  if (![ball.ownerId, ball.heldBy, ball.carry?.playerId].includes(outgoing.id)) return;
  endSimulationCarry(simulation);
  Object.assign(ball, { ownerId: null, heldBy: null, control: null, ...lyingStill(), excludedId: null });
  delete ball.keeperPunt;
  delete ball.keeperThrow;
  simulation.ownerDecision = { selected: null, forcedPlayerId: null };
  simulation.passing = { options: [], selected: null, requested: null, nextEvaluationTick: simulation.tick };
}

// A pass chosen for a man who has left the pitch must be chosen again.
function cancelPassToReplacedPlayer(simulation, outgoing) {
  const passing = simulation.passing;
  if (passing.selected?.toId === outgoing.id) { passing.selected = null; passing.nextEvaluationTick = simulation.tick; }
  if (passing.requested?.toId === outgoing.id) passing.requested = null;
}

function copySubstitutionSlot(incoming, outgoing) {
  incoming.position = { ...outgoing.position };
  incoming.target = { ...outgoing.position };
  incoming.heading = outgoing.heading;
  if (incoming.slot === outgoing.slot) { incoming.anchor = { ...outgoing.anchor }; incoming.line = outgoing.line; }
}

function replaceTeamPlayer(simulation, { team, outgoing, incoming }) {
  const index = team.players.indexOf(outgoing);
  outgoing.replaced = true;
  outgoing.leftSeconds ??= simulation.time;
  incoming.enteredSeconds = simulation.time;
  if (index >= 0) { team.players.splice(index, 1, incoming); simulation.departed.push(outgoing); }
  else team.players.push(incoming);
}

function repairSubstitutionRestart(simulation, { outgoing, incoming }) {
  if (simulation.match.restart) simulation.match.restart = null;
  const ballRestart = simulation.ball.restart;
  const team = simulation.teams.find(candidate => candidate.id === outgoing.teamId);
  if (ballRestart?.takerId === outgoing.id && usesSimulationRestartSpecialist(simulation, team, ballRestart)) {
    // The incoming player is not necessarily the next best specialist.
    ballRestart.takerId = null;
    return;
  }
  for (const restart of [simulation.ball.restart, simulation.referee.stoppage]) {
    if (restart?.takerId === outgoing.id) restart.takerId = incoming.id;
  }
}
