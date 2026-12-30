import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import PASS_DATA from '../../data/player-passes.json';
import { clampSimValue, pointDistance } from './geometry.js';

const { legsMetres, stretchMetres, reflexSeconds } = BODY_DATA.taking, { reachableHeight } = MATCH_SIM_DATA.ball, { enoughMetres } = PASS_DATA.openness;
const STEP = MATCH_SIM_DATA.clock.stepSeconds / 2;

/* How many metres a pass leaves between itself and the opponent who gets nearest to it: less than nothing when he can put his foot in its
   way, and never more than are `enough`. He runs on as he runs until he has seen where it goes, and then as fast as he can to where it comes by.
   Whoever has no use for a pass with less room than `needed` is not told how much less it has. */
export function clearanceOfPass(way, opponents, { enough = enoughMetres, needed = -Infinity } = {}) {
  const lane = lookAlong(way), likeliest = likeliestToShut(opponents, lane);
  if (!likeliest) return enough;
  let least = leastClearance(likeliest, lane, { least: enough, needed });
  for (const opponent of opponents) {
    if (least < needed) break;
    if (opponent !== likeliest && !isOutOfReach(opponent, lane, least)) least = leastClearance(opponent, lane, { least, needed });
  }
  return least;
}

function lookAlong(way) {
  const looks = Math.ceil(way.ballSeconds / STEP), places = [];
  const placeAt = look => places[look] ??= way.placeAfter(Math.min(look * STEP, way.ballSeconds));
  return { looks, placeAt, isStraight: !!way.isStraight, ballSeconds: way.ballSeconds, start: placeAt(0), end: placeAt(looks), stride: pointDistance(placeAt(0), placeAt(1)), highFrom: way.highFrom ?? Infinity, lowAgain: Math.floor((way.highUntil ?? 0) / STEP) };
}

/* Most passes that are thought of are shut by one man, so he who stands nearest to the way of the ball is looked at before the others, or
   nearest to where a lob comes down. */
function likeliestToShut(opponents, { start, end, isStraight }) {
  let likeliest = null, least = Infinity;
  for (const opponent of opponents) {
    const metres = metresFromWay(opponent, 0, isStraight ? start : end, end);
    if (metres < least) { least = metres; likeliest = opponent; }
  }
  return likeliest;
}

function isOutOfReach(opponent, { start, end, isStraight, ballSeconds }, metres) {
  if (!isStraight) return false;
  const { velocity, limits } = opponent, carried = (Math.abs(velocity.x) + Math.abs(velocity.y)) * Math.min(ballSeconds, limits.reactionSeconds);
  return metresFromWay(opponent, 0, start, end) - carried - reachAfter(limits, ballSeconds) - stretchMetres + legsMetres >= metres;
}

/* The same as from every single look, for a fraction of the work: he and the ball can only come so much nearer to each other from one look
   to the next, so those that cannot bring him nearer than `least` are left out. So are those at a lob that is over everybody's head. */
function leastClearance(opponent, { looks, placeAt, stride, highFrom, lowAgain }, { least, needed }) {
  const closing = stride + opponent.limits.maxSpeed * STEP;
  for (let look = 1; look <= looks && least >= needed;) {
    if (look < lowAgain && look * STEP > highFrom) look = lowAgain;
    const seconds = look * STEP, to = placeAt(look), metres = metresFromWay(opponent, seconds, placeAt(look - 1), to) - reachAfter(opponent.limits, seconds);
    if (to.height <= reachableHeight) least = Math.min(least, metres);
    const suddenly = seconds <= reflexSeconds ? stretchMetres - legsMetres : 0;
    look += Math.max(1, Math.floor((metres - suddenly - least) / closing));
  }
  return least;
}

function reachAfter({ reactionSeconds, acceleration, maxSpeed }, seconds) {
  const after = Math.max(0, seconds - reactionSeconds);
  return (seconds <= reflexSeconds ? legsMetres : stretchMetres) + Math.min(acceleration * after * after / 2, maxSpeed * after);
}

// Written out, because it is asked thousands of times in every second of a match.
// eslint-disable-next-line max-params -- a new object for every question costs more than the answer
function metresFromWay({ position, velocity, limits }, seconds, from, to) {
  const before = Math.min(seconds, limits.reactionSeconds), x = position.x + velocity.x * before - from.x, y = position.y + velocity.y * before - from.y;
  const wayX = to.x - from.x, wayY = to.y - from.y, squared = wayX * wayX + wayY * wayY;
  const share = squared ? clampSimValue((x * wayX + y * wayY) / squared, 0, 1) : 0, offX = x - wayX * share, offY = y - wayY * share;
  return Math.sqrt(offX * offX + offY * offY);
}
