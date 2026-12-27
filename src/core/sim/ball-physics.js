import MATCH_SIM_DATA from '../../data/match-sim.json';
import { beginPath, endOf, isFlying, motionWithin, secondsDownTo, stretchAt, stretchesUntil } from './ball-path.js';
import { usualSpin } from './ball-spin.js';

const { hypot } = Math, LATEST_SECONDS = 12, HALVINGS = 30;

/* The one answer to where the ball is going. Everybody asks here: the match that moves it, those who run to it or wait for it, and the
   picture. A path that has been worked out is kept for as long as the ball is where it began. */
const paths = new WeakMap();

function pathOf(ball) {
  const known = paths.get(ball);
  if (known && beginsWith(known.stretches[0].motion, ball)) return known;
  const path = beginPath(motionOf(ball));
  paths.set(ball, path);
  return path;
}

export function motionOf(ball) {
  const { position, velocity, height, verticalVelocity, spin = usualSpin(ball) } = ball;
  return { position: { x: position.x, y: position.y }, velocity: { x: velocity.x, y: velocity.y }, height, verticalVelocity, spin: { x: spin.x, y: spin.y, up: spin.up } };
}

function beginsWith(motion, ball) {
  const { position, velocity, height, verticalVelocity, spin = usualSpin(ball) } = ball;
  return motion.position.x === position.x && motion.position.y === position.y && motion.velocity.x === velocity.x && motion.velocity.y === velocity.y
    && motion.height === height && motion.verticalVelocity === verticalVelocity && motion.spin.x === spin.x && motion.spin.y === spin.y && motion.spin.up === spin.up;
}

export function predictSimulationBall(ball, seconds) {
  const stretch = stretchAt(pathOf(ball), seconds);
  return motionWithin(stretch, seconds - stretch.begins);
}

/* When the ball first gets there, null when it never does: `passed` says of a motion how far beyond it is, below zero on the way to it. */
function momentOf(ball, passed) {
  for (const stretch of stretchesUntil(pathOf(ball), LATEST_SECONDS)) {
    const lasts = Math.min(stretch.lasts, LATEST_SECONDS);
    if (passed(motionWithin(stretch, lasts)) < 0) continue;
    return stretch.begins + momentWithin(stretch, { lasts, passed });
  }
  return null;
}

function momentWithin(stretch, { lasts, passed }) {
  let before = 0, after = lasts;
  if (passed(motionWithin(stretch, 0)) >= 0) return 0;
  for (let halving = 0; halving < HALVINGS; halving++) {
    const middle = (before + after) / 2;
    if (passed(motionWithin(stretch, middle)) < 0) before = middle; else after = middle;
  }
  return after;
}

// How long until it is on the grass; a ball that lies or rolls there already needs no time.
export function simulationBallLandingSeconds(ball) {
  for (const stretch of stretchesUntil(pathOf(ball), LATEST_SECONDS)) {
    if (!isFlying(stretch)) return stretch.begins;
    if (stretch.arrives) return endOf(stretch);
  }
  return LATEST_SECONDS;
}

// How long until it has gone so far over the ground, however it curls; Infinity when it stops before.
export function simulationBallTravelSeconds(ball, distance) {
  const { position } = ball;
  return momentOf(ball, motion => hypot(motion.position.x - position.x, motion.position.y - position.y) - distance) ?? Infinity;
}

// How long until it is level with a line across the pitch; Infinity when it goes the other way or stops before.
export function simulationBallSecondsToLine(ball, x) {
  const way = Math.sign(x - ball.position.x);
  return way ? momentOf(ball, motion => (motion.position.x - x) * way) ?? Infinity : 0;
}

// How long until it has come down to a height from above, a hair late so that it is not over it by a rounding; Infinity when it stays below it.
export function simulationBallDescentSeconds(ball, height) {
  for (const stretch of stretchesUntil(pathOf(ball), LATEST_SECONDS)) {
    if (!isFlying(stretch)) return Infinity;
    const seconds = secondsDownTo(stretch, height);
    if (seconds >= 0 && seconds <= stretch.lasts) return stretch.begins + seconds + MATCH_SIM_DATA.clock.epsilon;
  }
  return Infinity;
}
