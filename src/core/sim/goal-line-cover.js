import DEFENCE_DATA from '../../data/match-sim-team-defence.json';
import { simulationPlayerAvailable } from './duel-state.js';
import { pointDistance } from './geometry.js';
import { metresFromOwnGoal, ownGoal, placeFromOwnGoal } from './own-goal.js';

const { goalLine: settings } = DEFENCE_DATA;

/* With the keeper out of his goal somebody runs back onto the line, to the side the keeper leaves open. Who is farther from the goal than the
   ball would come too late, and helps more by going after the man. */
export function goalLineCover({ simulation: { ball }, team, available }) {
  const keeper = team.players.find(({ slot, sentOff }) => slot === 'GK' && !sentOff), goal = ownGoal(team), ballMetres = pointDistance(ball.position, goal);
  if (!keeper || !simulationPlayerAvailable(keeper) || metresFromOwnGoal(keeper.position, team) < settings.keeperOutMetres || ballMetres > settings.ballWithinMetres) return null;
  const target = placeFromOwnGoal(settings.beforeLineMetres, -Math.sign(ball.position.y) * settings.besideMetres, team);
  const player = available.filter(({ position }) => pointDistance(position, target) < ballMetres - settings.aheadMetres)
    .toSorted((left, right) => pointDistance(left.position, target) - pointDistance(right.position, target))[0];
  return player ? { player, target } : null;
}
