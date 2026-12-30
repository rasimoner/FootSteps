import ATTACK_DATA from '../../data/match-sim-attack.json';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, planningDistance, pointSquaredDistance, projectOntoSegment } from './geometry.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { patientOutletDepth, quickOutletDepth } from './team-orders.js';

const settings = ATTACK_DATA.support, { pitch } = MATCH_SIM_DATA, DEGREES = Math.PI / 180;

const sides = settings.bearings.flatMap(({ degrees, metres, worth }) => [-1, 1].map(side => ({ degrees: side * degrees, metres, worth, along: Math.cos(degrees * DEGREES) * metres, aside: side * Math.sin(degrees * DEGREES) * metres })));
// Whoever is farther from the ball than this is near no spot at all.
const mostInTheWay = 2 * Math.max(...settings.bearings.map(({ metres }) => metres)) + settings.enoughMetres + pitch.targetMargin;

/* Where his team-mates show themselves for a ball to their feet: each where nobody is on the way to him and he has some room, ahead of the ball if
   there is such a place, and no two of them on the same side. A team that is told to go forward, or to keep the ball, shows itself that much
   higher or deeper. */
export function supportSpots({ simulation, team, shape, available }) {
  const { position: ball } = simulation.ball, depth = (shape.mentalityAdvance ?? 0) + quickOutletDepth(team) + patientOutletDepth(team), helpers = [];
  const farthest = mostInTheWay + Math.abs(depth), opponents = simulation.teams.find(({ id }) => id !== team.id).players
    .filter(opponent => pointSquaredDistance(opponent.position, ball) < farthest * farthest && simulationPlayerAvailable(opponent));
  let spots = sides.map(side => spotAt(side, { ball, team, opponents, depth })), free = available.filter(player => planningDistance(player.position, ball) <= settings.farthestMetres);
  while (spots.length && free.length && helpers.length < settings.helpers) {
    const { player, spot } = bestPair(free, spots);
    helpers.push({ player, target: spot.target });
    free = free.filter(other => other !== player);
    spots = spots.filter(({ degrees }) => Math.abs(degrees - spot.degrees) >= settings.apartDegrees);
  }
  return helpers;
}

function bestPair(players, spots) {
  let best = null, most = -Infinity;
  for (const spot of spots) for (const player of players) {
    const worth = spot.worth - planningDistance(player.position, spot.target) * settings.runCost;
    if (worth > most) { most = worth; best = { player, spot }; }
  }
  return best;
}

function spotAt({ degrees, metres, worth, along, aside }, { ball, team, opponents, depth }) {
  const target = insidePitch({ x: ball.x + (along + depth) * team.direction, y: ball.y + aside });
  const near = (metres + settings.enoughMetres) ** 2;
  let room = settings.enoughMetres;
  for (const opponent of opponents) if (pointSquaredDistance(opponent.position, target) < near) room = Math.min(room, roomLeft(opponent, { ball, target }));
  return { target, degrees, worth: worth + room * settings.roomWorth };
}

// How far he still is from a ball that is rolled there when it comes by him, if he goes for it as soon as he sees it.
function roomLeft({ position, limits }, { ball, target }) {
  const nearest = projectOntoSegment(position, ball, target), seconds = Math.max(0, planningDistance(ball, nearest) / settings.ballSpeed - limits.reactionSeconds);
  return planningDistance(nearest, position) - Math.min(limits.acceleration * seconds * seconds / 2, limits.maxSpeed * seconds);
}

function insidePitch({ x, y }) {
  const most = size => size / 2 - pitch.targetMargin;
  return { x: clampSimValue(x, -most(pitch.length), most(pitch.length)), y: clampSimValue(y, -most(pitch.width), most(pitch.width)) };
}

export const hurriesToHelp = ({ role }, metres) => role === 'support' && metres >= settings.hurriesFromMetres;
