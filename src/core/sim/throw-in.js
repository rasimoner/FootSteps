import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { noSpin } from './ball-spin.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance, vectorLength } from './geometry.js';
import { angleBetween, bearing } from './shielding.js';
import { simulationRuntime } from './simulation-runtime.js';

const settings = MATCH_SIM_DATA.deadBalls, { throwIn } = RESTART_DATA, { epsilon } = MATCH_SIM_DATA.clock, { gravity } = MATCH_SIM_DATA.ball, RADIANS = Math.PI / 180;

/* Both hands let go of it over the head, so it does not spin. How far it goes is in its pace over the ground, or in the `power` behind it. */
export function throwBallIn(ball, { pace, power = 1 } = {}) {
  const share = pace ? pace / Math.hypot(ball.velocity.x, ball.velocity.y) : 1;
  Object.assign(ball, { velocity: { x: ball.velocity.x * share, y: ball.velocity.y * share }, height: settings.throwHeight,
    verticalVelocity: settings.throwVerticalSpeed * power, spin: noSpin() });
}

/* How hard and how high it is thrown to one who is so far away: it comes down to him at the height where he takes it, `seconds` later. */
export function throwOver(metres) {
  const power = 1 + Math.max(0, metres - throwIn.flatMetres) / throwIn.metresPerPower, up = settings.throwVerticalSpeed * power;
  const seconds = (up + Math.sqrt(up ** 2 + 2 * gravity * (settings.throwHeight - throwIn.takenHeight))) / gravity;
  return { power, seconds, pace: Math.min(throwIn.fastest, metres / seconds) };
}

// Where he will be when a ball that is thrown now comes to him.
export function thrownTo(spot, { position, velocity }) {
  const lead = throwOver(pointDistance(spot, position)).seconds * throwIn.leadShare;
  return withinLines({ x: position.x + velocity.x * lead, y: position.y + velocity.y * lead });
}

const { length, width } = MATCH_SIM_DATA.pitch, farthest = { x: length / 2 - throwIn.fromLineMetres, y: width / 2 - throwIn.fromLineMetres };
const withinLines = ({ x, y }) => ({ x: clampSimValue(x, -farthest.x, farthest.x), y: clampSimValue(y, -farthest.y, farthest.y) });

/* The man who is first at the line has the ball in his hands as soon as he can reach down for it; he need not have come to a stand. It has to
   lie where it went out. */
export function pickUpForThrow(simulation, restart) {
  const { ball } = simulation, taker = simulationRuntime(simulation).byId.get(restart.takerId);
  if (taker.duel.state === 'grounded' || !liesOnSpot(ball, restart) || pointDistance(taker.position, restart.position) > throwIn.pickUpMetres || vectorLength(taker.velocity) > throwIn.pickUpSpeed) return;
  restart.stage = 'held';
  ball.heldBy = taker.id;
  ball.height = MATCH_SIM_DATA.goalkeeper.carryHeight;
}

const liesOnSpot = ({ position, height, verticalVelocity, velocity }, restart) => pointDistance(position, restart.position) <= epsilon && !height && !verticalVelocity && !vectorLength(velocity);

export const mayBeThrownTo = (player, { takerId, position }) => player.id !== takerId && player.slot !== 'GK' && simulationPlayerAvailable(player)
  && pointDistance(player.position, position) <= throwIn.farthestMetres;

/* Two of the thrower's side come to him and ask for the ball: the nearest one, and the next one who does not stand the same way. */
export function askForThrow({ teams }, restart, targets) {
  const mates = teams.find(({ id }) => id === restart.teamId).players.filter(({ id, slot, sentOff }) => id !== restart.takerId && slot !== 'GK' && !sentOff)
    .toSorted((left, right) => pointDistance(left.position, restart.position) - pointDistance(right.position, restart.position));
  const first = mates.find(({ id }) => id === restart.receiverId) ?? mates[0], way = player => bearing(restart.position, player.position);
  const others = mates.filter(mate => mate !== first), second = others.find(mate => Math.abs(angleBetween(way(first), way(mate))) >= throwIn.apartDegrees * RADIANS) ?? others[0];
  restart.askers = [first, second].filter(Boolean).map(({ id }) => id);
  for (const [index, player] of [first, second].entries()) if (player) targets[player.id] = comeCloser(restart.position, player.position, throwIn.askers[index]);
}

function comeCloser(spot, position, { least, most }) {
  const metres = pointDistance(spot, position) || 1, share = clampSimValue(metres, least, most) / metres;
  return withinLines({ x: spot.x + (position.x - spot.x) * share, y: spot.y + (position.y - spot.y) * share });
}
