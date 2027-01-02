import { Vector3 } from 'three';
import MATCH_SIM_DATA from '../../../../data/match-sim.json';
import GOAL_SHOW from '../../../../data/goal-show.json';
import { POSTS } from './goal-obstacles.js';

const SIGHT_STEPS = 24, { bodies, motion: { goal: { netDepth } } } = GOAL_SHOW, { goalHeight, goalPostRadius, goalWidth, length } = MATCH_SIM_DATA.pitch;

/* Whether something stands between an eye and a point. A man is an upright pole, { x, z, height }, as thick as his body and thinner below
   his hips; `margin` makes everybody that much thicker, for a picture that is only planned. */
export const isHidden = (eye, point, { men, margin = 0 }) => isBehindMan(eye, point, { men, margin }) || isBehindGoalFrame(eye, point, margin);

export function isBehindMan(eye, point, { men, margin = 0 }) {
  return men.some(({ x, z, height }) => hides({ x, z, height }, { eye, point, radius: bodies.radius + margin, above: height > bodies.hipsHeight ? bodies.hipsHeight : 0 })
    || height > bodies.hipsHeight && hides({ x, z, height: bodies.hipsHeight }, { eye, point, radius: bodies.legsRadius + margin }));
}

export function isBehindGoalFrame(eye, point, margin = 0) {
  const radius = goalPostRadius + bodies.postMargin + margin / 2;
  return POSTS.some(({ x, z }) => hides({ x, z, height: goalHeight }, { eye, point, radius })) || isBehindBar(eye, point, radius);
}

// The part of the way on which the line is over the pole: it is hidden if it is no higher than the pole there, and not below where that begins.
function hides({ x, z, height }, { eye, point, radius, above = 0 }) {
  const wayX = point.x - eye.x, wayZ = point.z - eye.z, squared = wayX ** 2 + wayZ ** 2;
  if (squared === 0) return false;
  const nearest = ((x - eye.x) * wayX + (z - eye.z) * wayZ) / squared, off = Math.hypot(eye.x + wayX * nearest - x, eye.z + wayZ * nearest - z);
  if (off >= radius) return false;
  const half = Math.sqrt((radius ** 2 - off ** 2) / squared), from = Math.max(0, nearest - half), to = Math.min(1, nearest + half);
  const heights = [from, to].map(share => eye.y + (point.y - eye.y) * share);
  return from < to && Math.min(...heights) < height && Math.max(...heights) >= above;
}

function isBehindBar(eye, point, radius) {
  return [-1, 1].some(end => {
    const x = end * length / 2, share = (x - eye.x) / (point.x - eye.x);
    if (!(share > 0 && share < 1)) return false;
    return Math.abs(eye.y + (point.y - eye.y) * share - goalHeight - goalPostRadius) < radius && Math.abs(eye.z + (point.z - eye.z) * share) < goalWidth / 2 + radius;
  });
}

/* A net is in the way, too, unless one looks into the goal through its mouth, or both are in there. Each goal is a box behind its line. */
export function isBehindNet(eye, point) {
  return [-1, 1].some(end => {
    const line = length / 2, inBox = ({ x, y, z }) => { const depth = end * x - line; return depth > 0 && depth < netDepth && Math.abs(z) < goalWidth / 2 && y < goalHeight; };
    const sights = Array.from({ length: SIGHT_STEPS + 1 }, (_, step) => step / SIGHT_STEPS).map(share => ({ x: eye.x + (point.x - eye.x) * share, y: eye.y + (point.y - eye.y) * share, z: eye.z + (point.z - eye.z) * share }));
    const entered = sights.findIndex(inBox);
    if (entered < 0) return false;
    return !inBox(point) || entered > 0 && end * sights[entered - 1].x > line;
  });
}

// Whether a point is within a picture, `view` being { position, look, fov } with the fov from its lower to its upper edge, in degrees.
export function isInPicture({ position, look, fov }, point, aspect) {
  const ahead = look.clone().sub(position).normalize(), across = new Vector3(-ahead.z, 0, ahead.x).normalize(), up = across.clone().cross(ahead);
  const off = new Vector3(point.x, point.y, point.z).sub(position), depth = off.dot(ahead), half = Math.tan(fov * Math.PI / 360) * depth;
  return depth > 0 && Math.abs(off.dot(up)) < half && Math.abs(off.dot(across)) < half * aspect;
}
