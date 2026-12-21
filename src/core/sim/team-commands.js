import { applyPositionSuitability } from './position-suitability.js';
import { applyCoachResponse } from './coach-response.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { validateSimulationTactics } from './tactic-settings.js';
import { emitSimulationEvent } from './ball-events.js';
import { invalidateSimulationPlanning } from './off-ball-roles.js';
import { invalidateSimulationRuntime } from './simulation-runtime.js';

export function commandSimulationTactics(simulation, command) {
  const team = simulation.teams.find(candidate => candidate.id === command.teamId);
  if (!team) throw new TypeError('Unknown tactic team.');
  const tactics = { ...team.tactics, ...command.tactics };
  validateSimulationTactics(tactics);
  if (command.formation && !Object.hasOwn(MATCH_SIM_DATA.formations, command.formation)) throw new TypeError('Unknown formation.');
  if (command.formation && command.formation !== team.formation) applyTeamFormation(simulation, team, command.formation);
  team.tactics = tactics;
  for (const player of team.players) player.nextDecisionTick = simulation.tick + player.limits.reactionTicks;
  invalidateSimulationPlanning(team);
  invalidateSimulationRuntime(simulation);
  emitSimulationEvent(simulation, { type: 'tactics', tick: simulation.tick, teamId: team.id, tactics: { ...tactics }, formation: team.formation, success: true });
}

function applyTeamFormation(simulation, team, formation) {
  const previous = MATCH_SIM_DATA.formations[team.formation], next = MATCH_SIM_DATA.formations[formation];
  const transitions = MATCH_SIM_DATA.formationTransitions[team.formation][formation];
  const slotMap = new Map(previous.map(anchor => [anchor.slot, transitions[anchor.slot] ?? anchor.slot]));
  const players = [...team.players, ...vacantInjurySlots(simulation, team)];
  for (const player of players) moveFormationAnchor(player, previous, next.find(anchor => anchor.slot === slotMap.get(player.slot)));
  for (const pending of simulation.commands.substitutions.filter(command => command.teamId === team.id)) pending.slot = slotMap.get(pending.slot);
  team.formation = formation;
}

function vacantInjurySlots(simulation, team) {
  return simulation.departed.filter(player => player.teamId === team.id && player.injured && !player.replaced);
}

function moveFormationAnchor(player, previous, next) {
  const old = previous.find(anchor => anchor.slot === player.slot);
  // Carry the player's custom offset to the new tactical anchor, not his on-field position.
  const anchor = { x: next.x + (player.anchor.x - old.x), y: next.y + (player.anchor.y - old.y) };
  Object.assign(player, { slot: next.slot, line: next.line, anchor });
  applyPositionSuitability(player);
}

export function commandSimulationInstruction(simulation, command) {
  const team = simulation.teams.find(candidate => candidate.id === command.teamId);
  const player = team?.players.find(candidate => candidate.id === command.playerId && !candidate.sentOff);
  const instruction = MATCH_SIM_DATA.instructions[command.key];
  if (!player || !instruction) throw new TypeError('Unknown instruction or player.');
  if ((player.instruction ?? 'balanced') !== command.key) {
    player.nextDecisionTick = simulation.tick;
    invalidateSimulationPlanning(team);
    invalidateSimulationRuntime(simulation);
  }
  player.instruction = command.key;
  emitSimulationEvent(simulation, { type: 'instruction', tick: simulation.tick, teamId: team.id, fromId: player.id,
    key: command.key, effective: instruction.effective, success: true });
}

export function commandSimulationMotivation(simulation, command) {
  const team = simulation.teams.find(candidate => candidate.id === command.teamId);
  if (!team) throw new TypeError('Unknown motivation team.');
  const effective = applyCoachResponse(simulation, team, command.changes);
  if (effective) invalidateSimulationRuntime(simulation);
  emitSimulationEvent(simulation, { type: 'motivation', tick: simulation.tick, teamId: command.teamId, kind: command.kind, effective, success: true });
}
