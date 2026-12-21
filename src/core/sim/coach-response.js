import { adjustCareerMorale } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';

const settings = MATCH_SIM_DATA.coachResponse;

export function applyCoachResponse(simulation, team, changes = []) {
  let applied = false;
  for (const { id, delta } of changes) {
    const player = team.players.find(candidate => candidate.id === id && !candidate.sentOff);
    if (!player || !Number.isFinite(delta) || !delta) continue;
    if (adjustCareerMorale(player, delta)) applied = true;
    const ticks = Math.min(settings.maximumReactionTicks, Math.round(Math.abs(delta) / settings.pointsPerTick));
    if (!ticks) continue;
    player.coachResponse = { reactionAdjustment: -Math.sign(delta) * ticks, untilMatchSecond: simulation.matchTime + settings.durationMatchSeconds };
    player.nextDecisionTick = Math.min(player.nextDecisionTick, simulation.tick + motivatedReactionTicks(simulation, player));
    applied = true;
  }
  return applied;
}

export function motivatedReactionTicks(simulation, player) {
  const response = player.coachResponse;
  if (!response || simulation.matchTime >= response.untilMatchSecond) return player.limits.reactionTicks;
  return Math.max(1, player.limits.reactionTicks + response.reactionAdjustment);
}
