import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';

// The durable match event history already records each offender and caution.
// A caution starts a new accumulation; another player's fouls never count.
export function persistentFoulAssessment(simulation, defender, assessment) {
  const settings = MATCH_SIM_DATA.refereeing;
  if (!usesCareerGameplayRules(simulation) || assessment.redCandidate || assessment.severity >= settings.yellowThreshold) return {};
  const count = unbookedFoulCount(simulation.events, defender.id) + 1;
  if (count >= settings.persistentYellowFouls) return { persistentCaution: true };
  if (count === settings.persistentWarningFouls) return { persistentWarning: true };
  return {};
}

function unbookedFoulCount(events, playerId) {
  let count = 0;
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index];
    if (event.fromId !== playerId) continue;
    if (event.type === 'yellow' || event.type === 'red') break;
    if (event.type === 'foul') count++;
  }
  return count;
}
