import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue } from './geometry.js';

// Bind once: hot steps also run in an isolated VM for deterministic acceptance tests.
const { max, sqrt, hypot, abs, atan2, sin, cos, SQRT2 } = Math;

// `brake` is how hard he can stop, which is more than he can speed up when he goes for the ball.
export function accelerateInsidePitch(player, desired, brake) {
  if (isClearOfPitchBoundaries(player)) return accelerate(player, desired, brake);
  const most = mostChange(player, desired, brake);
  const seconds = MATCH_SIM_DATA.clock.stepSeconds;
  const bounds = pitchVelocityBounds(player, seconds);
  const safeX = clampSimValue(player.velocity.x, bounds.minX, bounds.maxX);
  const safeY = clampSimValue(player.velocity.y, bounds.minY, bounds.maxY);
  const remaining = max(0, most * seconds - hypot(safeX - player.velocity.x, safeY - player.velocity.y));
  const changeX = desired.x - safeX, changeY = desired.y - safeY;
  const length = hypot(changeX, changeY);
  const factor = length > remaining ? remaining / length : 1;
  return { x: clampSimValue(safeX + changeX * factor, bounds.minX, bounds.maxX), y: clampSimValue(safeY + changeY * factor, bounds.minY, bounds.maxY) };
}

const mostChange = (player, desired, brake = player.limits.acceleration) => isSlowingDown(player, desired) ? brake : player.limits.acceleration;

const isSlowingDown = ({ velocity: { x, y } }, desired) => (desired.x - x) * x + (desired.y - y) * y < 0;

function isClearOfPitchBoundaries(player) {
  const clearance = player.limits.boundaryClearance;
  return abs(player.position.x) < MATCH_SIM_DATA.pitch.length / 2 - clearance && abs(player.position.y) < MATCH_SIM_DATA.pitch.width / 2 - clearance;
}

// Away from the lines, or for one who may cross them.
export function accelerate(player, desired, brake) {
  const changeX = desired.x - player.velocity.x, changeY = desired.y - player.velocity.y;
  const length = hypot(changeX, changeY), maximum = mostChange(player, desired, brake) * MATCH_SIM_DATA.clock.stepSeconds;
  const factor = length > maximum ? maximum / length : 1;
  return { x: player.velocity.x + changeX * factor, y: player.velocity.y + changeY * factor };
}

function pitchVelocityBounds(player, seconds) {
  const pitch = MATCH_SIM_DATA.pitch;
  // Each axis reserves its share of the vector acceleration, so corner braking is feasible too.
  const acceleration = player.limits.acceleration / SQRT2;
  return {
    minX: -safeBoundarySpeed(pitch.length / 2 + player.position.x, acceleration, seconds), maxX: safeBoundarySpeed(pitch.length / 2 - player.position.x, acceleration, seconds),
    minY: -safeBoundarySpeed(pitch.width / 2 + player.position.y, acceleration, seconds), maxY: safeBoundarySpeed(pitch.width / 2 - player.position.y, acceleration, seconds),
  };
}

function safeBoundarySpeed(distance, acceleration, seconds) {
  const brakingStep = acceleration * seconds;
  return max(0, sqrt(brakingStep * brakingStep + 2 * acceleration * max(0, distance)) - brakingStep);
}

// A curved run must still leave the original stopping distance on each axis.
export function limitTurnAtBoundary(player, velocity) {
  if (isClearOfPitchBoundaries(player)) return velocity;
  const bounds = pitchVelocityBounds(player, MATCH_SIM_DATA.clock.stepSeconds);
  return { x: clampSimValue(velocity.x, bounds.minX, bounds.maxX), y: clampSimValue(velocity.y, bounds.minY, bounds.maxY) };
}

/* A man with the ball who heads for the line runs on along it. He looks the way he really goes, not out over the line, unless
   he goes nearly straight at it and little is left of his run. */
export function courseInsidePitch(player, { way, pace }) {
  const wanted = { x: cos(way) * pace, y: sin(way) * pace }, { x, y } = limitTurnAtBoundary(player, wanted), left = hypot(x, y);
  if (x === wanted.x && y === wanted.y) return { way, pace };
  return { way: left > MATCH_SIM_DATA.dribbling.followsLineSpeed ? atan2(y, x) : way, pace: left };
}
