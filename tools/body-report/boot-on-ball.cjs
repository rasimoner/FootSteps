const { drawBall } = require('../ball-report/drawn-ball.cjs');

const WAYS = ['foot', 'shoulder', 'tackle'], WATCHED_SECONDS = 0.35, TOUCHING_METRES = 0.13, SHORTEST_STRETCH = 30;

/* How long after the ball has become his a man's drawn boot is really on it (before it: less than nothing), and how far
   the drawn ball is from the motor's at that moment. */
async function readBoots(changes, { view }) {
  const drawn = [];
  for (const change of changes.filter(({ how, frames }) => WAYS.includes(how) && frames.length > SHORTEST_STRETCH)) drawn.push({ how: change.how, ...readBoot(await drawBall(change.frames, { view }), change) });
  return drawn;
}

function readBoot(pictures, { time, winnerId }) {
  const touches = ({ legs }) => legs.some(({ id, distance }) => id === winnerId && distance <= TOUCHING_METRES);
  const first = pictures.find(picture => picture.time >= time - WATCHED_SECONDS && touches(picture)), then = pictures.find(picture => picture.time >= time);
  return { seconds: first ? first.time - time : null, apartMetres: then ? Math.hypot(then.ball.x - then.motorBall.x, then.ball.z - then.motorBall.z) : null };
}

function summarizeBoots(drawn) {
  const seconds = drawn.map(boot => boot.seconds ?? Infinity), apart = drawn.map(({ apartMetres }) => apartMetres).filter(metres => metres != null);
  return { changes: drawn.length, touchMedian: share(seconds, 0.5), touchP75: share(seconds, 0.75), touchP90: share(seconds, 0.9), apartMedian: share(apart, 0.5), apartP90: share(apart, 0.9) };
}

const share = (values, part) => Math.round(values.toSorted((a, b) => a - b)[Math.floor((values.length - 1) * part)] * 100) / 100;

module.exports = { readBoots, summarizeBoots };
