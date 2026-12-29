import RESTART_DATA from '../../data/match-sim-restarts.json';
import { pointDistance } from '../sim/geometry.js';
import { mayBeThrownTo } from '../sim/throw-in.js';
import { santraDirection } from './pass-aim.js';
import { whomHeShows } from './pass-receiver.js';

const { outlook } = RESTART_DATA.throwIn;

/* Whom the player throws to: the man his thumb shows him, who stays the one until it shows another. */
export function throwReceiver({ simulation: { ball: { restart } }, team }, input) {
  const { passAim = input } = input, thumb = santraDirection(passAim), current = team.players.find(({ id }) => id === restart.receiverId);
  const mates = team.players.filter(mate => mayBeThrownTo(mate, restart));
  if (!thumb.strength || !mates.length) return current;
  const { options, isShown } = whomHeShows(mates, restart.position, { ...thumb, picture: passAim.picture });
  return !isShown || options.includes(current) ? current : nearestTo(restart.position, options);
}

const nearestTo = (spot, players) => players.toSorted((left, right) => pointDistance(left.position, spot) - pointDistance(right.position, spot))[0];

// How free he is when the ball comes to him. Nobody is offside at a throw-in.
export function throwOutlook({ teams }, { teamId, position }) {
  const rivals = teams.find(({ id }) => id !== teamId).players.filter(({ sentOff }) => !sentOff), room = Math.min(...rivals.map(rival => pointDistance(rival.position, position)));
  if (room < outlook.closedMetres) return 'closed';
  return room < outlook.tightMetres ? 'tight' : 'open';
}
