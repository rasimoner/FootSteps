import BALANCE from '../../data/balance.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationCrossCandidate } from './cross-delivery.js';

export function careerCrossPassPreference(simulation, team, owner) {
  const bonus = BALANCE.careerCrossChoice[team.tactics.approach];
  if (!bonus || !usesCareerGameplayRules(simulation) || simulation.match.phase !== 'playing'
    || simulation.ball.restart || simulation.referee.stoppage || simulation.passing.requested) return null;
  return option => simulationCrossCandidate(simulation, owner, option) ? bonus : 0;
}
