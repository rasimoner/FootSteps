import AERIAL from '../../data/aerial-play.json';
import { CROSS_SPOTS, crossSpot } from './cross-spots.js';
import { pointDistance } from './geometry.js';

const { runsFromMetres } = AERIAL.cross;

/* While a cross is in the air whoever is near the goal goes where it may come down: one to each of the places that it is headed from, whoever is nearest
   to it. The place that somebody has gone to for the ball already is taken. */
export function crossRuns({ simulation: { ball }, team, available }) {
  const { flight } = ball;
  if (!flight?.cross) return [];
  const way = { direction: team.direction, side: Math.sign(flight.fromPos.y) || 1 }, places = CROSS_SPOTS.map(name => crossSpot(name, way));
  const taken = places.reduce((best, place) => pointDistance(place, flight.target) < pointDistance(best, flight.target) ? place : best);
  const free = available.filter(({ id, position, role }) => id !== flight.toId && role !== 'aerial' && pointDistance(position, places[1]) <= runsFromMetres), runs = [];
  for (const place of places.filter(candidate => candidate !== taken)) {
    const player = free.reduce((best, next) => !best || pointDistance(next.position, place) < pointDistance(best.position, place) ? next : best, null);
    if (!player) break;
    free.splice(free.indexOf(player), 1);
    runs.push({ player, target: place });
  }
  return runs;
}
