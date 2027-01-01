import AERIAL from '../../data/aerial-play.json';
import { pointDistance, subtractPoints } from './geometry.js';
import { foreseeLeaper } from './leap-foresight.js';
import { isLeaping, standOf } from './leap.js';
import { simulationRuntime } from './simulation-runtime.js';

const { leap: { roomMetres }, duel: { withinSeconds, withinMetres } } = AERIAL;

/* Where he goes up from when a rival goes up for the same ball. The two cannot stand in one place, and whoever tried would shove the other from under it: so
   the ball comes down between them, each on the side that he comes from. One who is in the air already gives no room any more, and the other has to leave
   it all. */
export function standWithRoom(simulation, player, now) {
  const stand = standOf(player.duel.leap), rival = rivalUpWith(simulation, player);
  if (!rival) return stand;
  const isUp = now >= rival.duel.leap.takeoffAt, his = isUp ? foreseeLeaper(rival, { now }).position : standOf(rival.duel.leap), missing = roomMetres - pointDistance(stand, his);
  return missing > 0 ? movedAside(stand, subtractPoints(player.position, rival.position), missing * (isUp ? 1 : 1 / 2)) : stand;
}

function rivalUpWith(simulation, { teamId, duel: { leap } }) {
  return simulationRuntime(simulation).players.find(other => other.teamId !== teamId && isLeaping(other) && !other.duel.leap.kind
    && Math.abs(other.duel.leap.contactAt - leap.contactAt) <= withinSeconds && pointDistance(other.duel.leap.place, leap.place) <= withinMetres);
}

function movedAside({ x, y }, way, metres) {
  const length = Math.hypot(way.x, way.y) || 1;
  return { x: x + way.x / length * metres, y: y + way.y / length * metres };
}
