import { usesCareerGameplayRules } from './gameplay-rules.js';
import { turnPowers } from './sharp-turn.js';
import { standsShielding } from './shielding.js';
import { simulationRuntime } from './simulation-runtime.js';

const STANDS_UP_TO_CARRIER = ['press', 'cover'];

/* How hard he slows down. Who stands up to a man who runs with the ball does it as hard as that man can: only then does he
   stay with him when he turns. Up to one who shields the ball he runs until he leans on him. */
export function brakeOf(simulation, player) {
  if (!STANDS_UP_TO_CARRIER.includes(player.role) || !usesCareerGameplayRules(simulation)) return player.limits.acceleration;
  const { ball: { ownerId, carry } } = simulation, carrier = simulationRuntime(simulation).byId.get(ownerId ?? carry?.playerId);
  return carrier && !standsShielding(carrier) ? turnPowers(player).brake : player.limits.acceleration;
}
