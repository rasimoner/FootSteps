import MATCH_SIM_DATA from '../../data/match-sim.json';
import { beginPath, endOf, isFlying, motionWithin, placeWithin, secondsDownTo, stretchAt, stretchesUntil } from './ball-path.js';
import { usualSpin } from './ball-spin.js';

const { sqrt } = Math, LATEST_SECONDS = 12, PATHS_KEPT = 4, GUESSES = 30, CLOSE_METRES = 1e-7;

/* The one answer to where the ball is going. Everybody asks here: the match that moves it, those who run to it or wait for it, and the
   picture. Most ask about the same few balls one after the other, so the latest paths are kept. */
const latest = { paths: [], next: 0 };

function pathOf(ball) {
  for (const known of latest.paths) if (beginsWith(known.stretches[0].motion, ball)) return known;
  const path = beginPath(motionOf(ball));
  latest.paths[latest.next] = path;
  latest.next = (latest.next + 1) % PATHS_KEPT;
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

/* When the ball first gets there, null when it never does: `passed` says of a place how far beyond it is, below zero on the way to it. */
function momentOn(path, passed) {
  for (const stretch of stretchesUntil(path, LATEST_SECONDS)) {
    const lasts = Math.min(stretch.lasts, LATEST_SECONDS), beyond = passed(placeWithin(stretch, lasts));
    if (beyond >= 0) return stretch.begins + momentWithin(stretch, { lasts, beyond, passed });
  }
  return null;
}

/* The way between two moments is all but straight, so where a straight one would pass is next to the answer. An end that stays put twice
   running counts for half as much from then on, which draws it in. */
function momentWithin(stretch, { lasts, beyond, passed }) {
  let kept = { seconds: 0, off: passed(placeWithin(stretch, 0)) }, last = { seconds: lasts, off: beyond };
  if (kept.off >= 0) return 0;
  for (let guess = 0; guess < GUESSES && Math.abs(last.off) > CLOSE_METRES; guess++) {
    const seconds = last.seconds + (kept.seconds - last.seconds) * last.off / (last.off - kept.off), next = { seconds, off: passed(placeWithin(stretch, seconds)) };
    if (next.off * last.off < 0) kept = last; else kept.off /= 2;
    last = next;
  }
  return last.seconds;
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
export const simulationBallTravelSeconds = (ball, distance) => secondsAlong(pathOf(ball), distance);

/* The way of a ball that somebody only thinks of, for whoever asks more than one thing about it: how long until it has gone so far, and
   where it is after a while. */
export const wayOfBall = beginPath;

export function secondsAlong(way, distance) {
  const { position } = way.stretches[0].motion;
  return momentOn(way, ({ x, y }) => { const along = x - position.x, aside = y - position.y; return sqrt(along * along + aside * aside) - distance; }) ?? Infinity;
}

export function placeAlong(way, seconds) {
  const stretch = stretchAt(way, seconds);
  return placeWithin(stretch, seconds - stretch.begins);
}

// How long until it is level with a line across the pitch; Infinity when it goes the other way or stops before.
export function simulationBallSecondsToLine(ball, x) {
  const way = Math.sign(x - ball.position.x);
  return way ? momentOn(pathOf(ball), place => (place.x - x) * way) ?? Infinity : 0;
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
