import ATTACK_DATA from '../../data/match-sim-attack.json';
import { simulationGoalProgress } from './attacking-space.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue } from './geometry.js';
import { isPressed, metresOfPressure } from './pressing-distance.js';

const { short, back, wall, switch: farSide } = ATTACK_DATA.waysOut;

/* What a man looks for when somebody comes at him: a short ball, one to a man who can play it straight back past the one who comes, or one
   backwards if there is nothing better. The far side counts whether he is pressed or not. */
export function pressedOutletPreference(simulation, team, owner) {
  if (!usesCareerGameplayRules(simulation)) return null;
  if (!isPressed(metresOfPressure(simulation, owner))) return switchValue;
  return option => switchValue(option) + shortValue(option) + wallValue(team, option) + backValue(team, option);
}

const switchValue = ({ fromPos, target, space }) => (Math.abs(target.y - fromPos.y) >= farSide.acrossMetres && space >= farSide.spaceMetres ? farSide.value : 0);
const shortValue = ({ distance }) => (distance <= short.metres ? short.value : 0);
const wallValue = (team, { distance, fromPos, target }) => (distance <= wall.metres && simulationGoalProgress(team, fromPos, target) >= wall.leastProgress ? wall.value : 0);
const backValue = (team, { fromPos, target }) => clampSimValue(-simulationGoalProgress(team, fromPos, target), 0, back.metres) * back.metreValue;
