import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import { emitSimulationEvent } from './ball-events.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { pointDistance } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';

const settings = CAREER_SIM_DATA.possessionCommentary;

export function observePossessionCommentary(simulation, control) {
  const { ball, match, referee } = simulation;
  if (!usesCareerGameplayRules(simulation) || match.phase !== 'playing' || referee.stoppage || ball.restart || ball.heldBy != null) return;
  const carrier = simulationRuntime(simulation).byId.get(ball.ownerId);
  if (!carrier || !simulationPlayerAvailable(carrier)) return;
  const rival = simulation.teams.find(team => team.id !== carrier.teamId);
  observePressure(simulation, { carrier, rival, control });
  observeShielding(simulation, carrier, rival);
}

function observePressure(simulation, { carrier, rival, control }) {
  if (hasRecentCue(simulation, { type: 'press', teamId: rival.id })) return;
  const presser = rival.players.find(player => pressureRun(player, carrier, control));
  if (presser) narrateMovement(simulation, 'press', { actor: presser, target: carrier });
}

function pressureRun(player, carrier, control) {
  if (!simulationPlayerAvailable(player) || player.duel.tackle) return false;
  if (control?.playerId === player.id ? !manualPressure(control) : player.role !== 'press') return false;
  const distance = pointDistance(player.position, carrier.position);
  if (distance <= 0 || distance > settings.pressDistance) return false;
  const approach = (carrier.position.x - player.position.x) * player.velocity.x
    + (carrier.position.y - player.position.y) * player.velocity.y;
  return approach >= distance * settings.pressApproachSpeed;
}

function manualPressure(control) {
  return control.derby && control.defend && (control.action === 'press' || control.action === 'track');
}

function observeShielding(simulation, carrier, rival) {
  if (carrier.motionMode !== 'shield' || simulation.ownerDecision.selected !== 'shield') return;
  if (!rival.players.some(player => simulationPlayerAvailable(player)
    && pointDistance(player.position, carrier.position) <= settings.shieldOpponentDistance)) return;
  if (!hasRecentCue(simulation, { type: 'hold', teamId: carrier.teamId })) {
    narrateMovement(simulation, 'hold', { actor: carrier });
  }
}

function hasRecentCue(simulation, { type, teamId }) {
  const cutoff = simulation.time - settings.repeatSeconds;
  const events = simulation.events;
  // The event log is restored with active matches; no new saved state is needed.
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index];
    if (event.time < cutoff && event.tick < simulation.ball.ownerSinceTick) return false;
    if (event.type === type && event.teamId === teamId) return true;
  }
  return false;
}

function narrateMovement(simulation, type, { actor, target }) {
  emitSimulationEvent(simulation, { type, teamId: actor.teamId, fromId: actor.id, toId: target?.id ?? null,
    fromPos: { ...actor.position }, toPos: target ? { ...target.position } : null });
}
