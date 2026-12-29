import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance, projectOntoSegment } from '../sim/geometry.js';

const { standsWithinMetres, nearestMetres, farthestMetres, clearOfMenMetres, most } = PLAYER_DEFENCE.lane;

/* The passes of the other team that a man stands in the way of: to whom each one would go, and `at`, where on its way he is. */
export function closedLanes({ ball, teams }, man) {
  const rivals = teams.find(({ id }) => id !== man.teamId).players.filter(({ sentOff }) => !sentOff), passer = rivals.find(({ id }) => id === (ball.ownerId ?? ball.carry?.playerId));
  if (!passer) return [];
  const mates = rivals.filter(mate => isWorthClosing(pointDistance(mate.position, passer.position))).toSorted((left, right) => pointDistance(left.position, man.position) - pointDistance(right.position, man.position));
  return mates.map(({ id, position }) => ({ receiverId: id, at: projectOntoSegment(man.position, ball.position, position), ends: [passer.position, position] }))
    .filter(({ at, ends }) => pointDistance(at, man.position) <= standsWithinMetres && ends.every(end => pointDistance(end, at) >= clearOfMenMetres)).slice(0, most)
    .map(({ receiverId, at }) => ({ receiverId, at }));
}

const isWorthClosing = metres => metres >= nearestMetres && metres <= farthestMetres;
