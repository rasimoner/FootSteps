import { usesNaturalMatchClock } from './simulation-clock.js';

// Natural-clock career matches have workload tracking. Preserve historical
// reference saves and standalone demo fixtures independently of control mode.
export function usesCareerGameplayRules(simulation) {
  return usesNaturalMatchClock(simulation) && simulation.workload?.enabled === true;
}
