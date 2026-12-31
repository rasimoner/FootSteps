import ATTACK_DATA from '../../data/match-sim-attack.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { isFacedByPlayer } from './led-man.js';
import { isPressed, metresOfPressure } from './pressing-distance.js';
import { teamCharacter } from './team-character.js';

const { shieldPressureWeight, dribblePressureWeight, pressedHoldSeconds, openRoadSeconds, openRoadPressureShare, facedByPlayer } = ATTACK_DATA.holder, { ownerDecision: weights } = MATCH_SIM_DATA;

/* What an opponent near him means to the man on the ball. In a career match he does not turn his back on the game for long
   while there is somebody to play it to, and runs on when the one who presses him is not in his way. From the player's own man he covers it for
   longer: a finger needs the time that a computer does not. */
export function holdingWeights(simulation, owner, pressure) {
  if (!usesCareerGameplayRules(simulation)) return { shieldValue: pressure * weights.shieldPressureWeight, dribbleCost: () => pressure * weights.dribblePressureCost };
  const isOpen = ({ safeSeconds }) => safeSeconds >= openRoadSeconds;
  const shieldWeight = isFacedByPlayer(simulation, owner, facedByPlayer.withinMetres) ? facedByPlayer.shieldPressureWeight : shieldPressureWeight;
  return { shieldValue: pressure * shieldWeight, dribbleCost: road => pressure * dribblePressureWeight * (isOpen(road) ? openRoadPressureShare : 1) };
}

// How much longer he looks up than he would by himself: as his team plays, and less when somebody is about to be on him. A pass that he is told to play waits for neither.
export function extraHoldSeconds(simulation, owner) {
  if (!usesCareerGameplayRules(simulation) || simulation.passing.requested) return 0;
  return teamCharacter(simulation.teams.find(({ id }) => id === owner.teamId), 'holdSeconds') - (isPressed(metresOfPressure(simulation, owner)) ? pressedHoldSeconds : 0);
}
