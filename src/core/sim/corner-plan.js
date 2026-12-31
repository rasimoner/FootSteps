import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { placesOutsideArea } from './corner-second-ball.js';
import { crossSpot, CROSS_SPOTS, goalSide, runBegins, shortCornerPlace } from './cross-spots.js';
import { pointDistance } from './geometry.js';
import { placeFromOwnGoal } from './own-goal.js';
import { drawSimulationRandom } from './simulation-runtime.js';

const { servedShares, posts } = AERIAL.cross, { pitch: { goalWidth } } = MATCH_SIM_DATA;

/* A corner is played to one of three places, and a man runs to each of them: nobody can tell from their runs whom it is meant for. The one whom it suits
   best, by `cost`, gets the place that it is served to. */
export function planCornerRuns(simulation, team, { runners, cost, side, served = drawServedSpot(simulation), offersShort = false }) {
  const way = { direction: team.direction, side }, free = [...runners], chosen = {};
  for (const name of [served, ...CROSS_SPOTS.filter(spot => spot !== served)]) {
    const spot = crossSpot(name, way), runner = free.reduce((best, next) => !best || cost(next, spot) < cost(best, spot) ? next : best, null);
    if (!runner) break;
    chosen[name] = runner.id;
    free.splice(free.indexOf(runner), 1);
  }
  if (chosen[served] == null) return null;
  const plan = { kind: 'cross', target: crossSpot(served, way), receiverId: chosen[served], side, runs: chosen };
  return offersShort && free.length ? { ...plan, shortId: takeNearest(free, shortCornerPlace(way)).id } : plan;
}

function drawServedSpot(simulation) {
  let left = drawSimulationRandom(simulation);
  return CROSS_SPOTS.find(name => (left -= servedShares[name]) < 0) ?? CROSS_SPOTS.at(-1);
}

/* Where they all stand for it, and once the taker runs up, where they run to: every runner has a man at his side, on the side of the goal, two more
   keep the posts, and one of each team waits outside the area. */
export function cornerPlaces(simulation, restart, { isUnderWay }) {
  const { teamId, delivery: { runs, side, shortId } } = restart, attack = simulation.teams.find(({ id }) => id === teamId), defence = simulation.teams.find(({ id }) => id !== teamId);
  const way = { direction: attack.direction, side }, defenders = freeMen(defence), places = {};
  for (const [name, id] of Object.entries(runs)) {
    const begins = runBegins(name, way), marker = takeNearest(defenders, begins);
    places[id] = isUnderWay ? crossSpot(name, way) : begins;
    if (marker) places[marker.id] = goalSide(places[id], way);
  }
  if (isUnderWay) return places;
  if (shortId) places[shortId] = shortCornerPlace(way);
  for (const place of postsOf(defence)) sendNearest(places, defenders, place);
  const outside = placesOutsideArea(way);
  sendNearest(places, defenders, outside.defender);
  sendNearest(places, freeMen(attack).filter(({ id }) => id !== restart.takerId && !places[id]), outside.attacker);
  return places;
}

const freeMen = ({ players }) => players.filter(({ slot, sentOff }) => slot !== 'GK' && !sentOff);

function takeNearest(players, place) {
  const nearest = players.reduce((best, next) => !best || pointDistance(next.position, place) < pointDistance(best.position, place) ? next : best, null);
  if (nearest) players.splice(players.indexOf(nearest), 1);
  return nearest;
}

function sendNearest(places, players, place) {
  const player = takeNearest(players, place);
  if (player) places[player.id] = place;
}

const postsOf = team => [-1, 1].map(post => placeFromOwnGoal(posts.goalMetres, post * (goalWidth / 2 - posts.insideMetres), team));
