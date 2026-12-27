import { simulationPlayerAvailable } from './duel-state.js';

/* Which way a placed shot should bend, 'left' or 'right' as the shooter sees it: out past the keeper and in again behind him, so towards
   the side he stands on. Null when nobody is in the way, or when the shot is not meant to bend. */
export function curlRoundKeeper({ teams, ball }, { teamId }, { style, target }) {
  const team = teams.find(({ id }) => id === teamId), keeper = teams.find(({ id }) => id !== teamId).players.find(player => player.slot === 'GK' && simulationPlayerAvailable(player));
  if (style !== 'placed' || !keeper) return null;
  const share = (keeper.position.x - ball.position.x) / (target.x - ball.position.x);
  if (share <= 0 || share >= 1) return null;
  const off = keeper.position.y - (ball.position.y + (target.y - ball.position.y) * share);
  return off * team.direction < 0 ? 'left' : 'right';
}
