const { ball: { radius } } = require('../../src/data/match-sim.json');

const POKED_METRES = 0.05, ALLOWED_METRES = 0.02, TOUCHED_METRES = 0.02;
const TURN_RADIANS = 35 * Math.PI / 180, TURN_PICTURES = 3, MOVING_METRES_PER_SECOND = 0.6;

/* What the pictures of a stretch say about the ball at the feet. A poke is an unbroken time one leg is more than 5 cm
   inside the ball; a turn is a place where the ball goes another way, which only a foot on it can make it do. */
function readTouches(pictures) {
  const seconds = pictures[1].time - pictures[0].time, played = pictures.map(picture => ({ ...picture, depth: depthOf(picture), gap: Math.min(...picture.legs.map(({ distance }) => distance - radius), Infinity) }));
  const carried = played.filter(isCarried), minutes = carried.length * seconds / 60, turns = turnsOf(played, seconds);
  return { carriedSeconds: round(carried.length * seconds), pokesPerMinute: round(pokesOf(pictures) / minutes), pokedPercent: percent(carried.filter(({ depth }) => depth > POKED_METRES).length, carried.length),
    overTwoCentimetresPercent: percent(carried.filter(({ depth }) => depth > ALLOWED_METRES).length, carried.length), deepestCentimetres: round(100 * Math.max(0, ...carried.map(({ depth }) => depth))),
    turns: turns.length, turnsWithoutAFoot: turns.filter(({ touched }) => !touched).length };
}

const depthOf = ({ legs }) => Math.max(0, ...legs.map(({ distance }) => radius - distance));

// In somebody's feet, and not being struck.
const isCarried = ({ carrier, held, struck }) => carrier != null && !held && !struck;

function pokesOf(pictures) {
  const inside = new Set();
  let pokes = 0;
  for (const picture of pictures) {
    const now = new Set(isCarried(picture) ? picture.legs.filter(({ distance }) => radius - distance > POKED_METRES).map(({ id, side }) => `${id} ${side}`) : []);
    for (const leg of now) if (!inside.has(leg)) { pokes++; inside.add(leg); }
    for (const leg of inside) if (!now.has(leg)) inside.delete(leg);
  }
  return pokes;
}

/* The way the ball goes over the last pictures against the way it goes over the next ones. One turn is counted once, where
   it is sharpest. */
function turnsOf(pictures, seconds) {
  const angles = pictures.map((picture, index) => isCarried(picture) ? angleAt(pictures, index, seconds) : 0);
  return angles.flatMap((angle, index) => {
    const around = angles.slice(Math.max(0, index - TURN_PICTURES), index + TURN_PICTURES + 1);
    if (angle < TURN_RADIANS || angle < Math.max(...around) || angles.slice(Math.max(0, index - TURN_PICTURES), index).includes(angle)) return [];
    const near = pictures.slice(Math.max(0, index - 1), index + 2);
    return [{ time: pictures[index].time, degrees: angle * 180 / Math.PI, touched: near.some(({ gap }) => gap < TOUCHED_METRES) }];
  });
}

function angleAt(pictures, index, seconds) {
  const before = pictures[index - TURN_PICTURES], here = pictures[index], after = pictures[index + TURN_PICTURES];
  if (!before || !after) return 0;
  const came = way(before.ball, here.ball), goes = way(here.ball, after.ball), least = MOVING_METRES_PER_SECOND * seconds * TURN_PICTURES;
  if (Math.hypot(came.x, came.z) < least || Math.hypot(goes.x, goes.z) < least) return 0;
  return Math.abs(Math.atan2(came.x * goes.z - came.z * goes.x, came.x * goes.x + came.z * goes.z));
}

const way = (from, to) => ({ x: to.x - from.x, z: to.z - from.z });
const round = value => Number(value.toFixed(1)), percent = (part, whole) => whole ? Number((100 * part / whole).toFixed(2)) : 0;

module.exports = { readTouches, turnsOf, depthOf, isCarried };
