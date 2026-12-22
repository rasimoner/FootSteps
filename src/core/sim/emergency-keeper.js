import { simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { invalidateSimulationPlanning } from './off-ball-roles.js';
import { applyPositionSuitability } from './position-suitability.js';

export function appointEmergencyKeeper(simulation, dismissed) {
  if (dismissed.slot !== 'GK' || !usesCareerGameplayRules(simulation)) return null;
  const team = simulation.teams.find(candidate => candidate.id === dismissed.teamId);
  const candidates = team.players.filter(player => player !== dismissed && !player.sentOff);
  const replacement = deepestPlayer(candidates.filter(simulationPlayerAvailable), team.direction)
    ?? deepestPlayer(candidates, team.direction);
  if (!replacement) return null;

  // Swapping the slots keeps formations and queued substitutions unambiguous.
  const vacantSlot = playerSlot(replacement);
  Object.assign(replacement, playerSlot(dismissed), { role: 'keeper', nextDecisionTick: simulation.tick });
  Object.assign(dismissed, vacantSlot);
  applyPositionSuitability(replacement);
  for (const pending of simulation.commands.substitutions) {
    if (pending.outId === replacement.id) pending.slot = replacement.slot;
  }
  invalidateSimulationPlanning(team);
  return replacement.id;
}

function playerSlot({ slot, line, anchor }) {
  return { slot, line, anchor };
}

function deepestPlayer(players, direction) {
  return players.reduce((deepest, player) =>
    !deepest || (player.position.x - deepest.position.x) * direction < 0 ? player : deepest, null);
}
