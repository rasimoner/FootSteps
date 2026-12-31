import ATTACK_DATA from '../../data/match-sim-attack.json';
import { isOnHisFeet } from './duel-state.js';
import { planningDistance } from './geometry.js';

// How near the nearest opponent is to him who can do something about it.
export function metresOfPressure({ teams }, { teamId, position }) {
  let nearest = Infinity;
  for (const opponent of teams.find(({ id }) => id !== teamId).players) if (isOnHisFeet(opponent)) nearest = Math.min(nearest, planningDistance(opponent.position, position));
  return nearest;
}

export const isPressed = metres => metres <= ATTACK_DATA.holder.pressedMetres;
