import BALANCE from '../../data/balance.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';

export function careerTempoProfile(simulation, team) {
  const profiles = BALANCE.careerTempo;
  return (usesCareerGameplayRules(simulation) && profiles[team?.tactics.tempo]) || profiles.Normal;
}
