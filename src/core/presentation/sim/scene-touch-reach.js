import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import { sizeOf } from '../match3d/newview/rig.js';

const { reach: limits } = DRIBBLE_VIEW, { clamp, smoothstep } = THREE.MathUtils, SQUARE = Math.PI / 2;
const HIP_ACROSS = 0.085, TOE_AHEAD = 0.1, TOE_FROM_BALL = { low: 0.2, sole: 0, heel: 0.3 }, sideSign = { Left: 1, Right: -1 };

/* How much of its reach a leg needs for a touch, 1 being all of it, and Infinity for one no man plays with that boot: he
   would have to reach behind him, across himself, or over a ball he stands above. `slack` is how much further a touch may
   go that he has begun already. */
export function stretchTo(path, touch, slack = 1) {
  const direction = path.bodyAt(touch.after), size = sizeOf(path.actor), toe = toeAt(path, touch), spot = { ahead: toe.dot(direction) / size, outward: toe.dot(leftOf(direction)) * sideSign[touch.side] / size };
  const trails = path.runs && spot.ahead < 0 && touch.push.dot(direction) > limits.trailing.push, reach = trails ? limits.trailing.farthest : reachOf(path, { touch, spot, direction, slack });
  if (spot.outward < -(touch.style === 'sole' ? soleReach(touch).across : limits.across) * slack || !reach) return Infinity;
  const hip = leftOf(direction).multiplyScalar(sideSign[touch.side] * HIP_ACROSS * size);
  return toe.sub(hip).addScaledVector(direction, trails ? 0 : -TOE_AHEAD * size).length() / (reach * size * slack);
}

// How far the leg gets that plays the ball in this way, or 0 if it cannot be played so.
function reachOf(path, { touch, spot, direction, slack }) {
  if (touch.style === 'heel') return touch.push.dot(direction) < -limits.heel.push / slack ? limits.farthest.low : 0;
  if (touch.style === 'low') return Math.abs(pushedInwards(touch, direction)) < limits.pushRadians * slack ? limits.farthest.low : 0;
  const isNear = isBeforeHim(spot, { slack, farthest: soleReach(touch).farthest }) || isBesideHim(spot, slack);
  return isNear && (slack > 1 || holdsBack(path, touch)) ? soleReach(touch).leg : 0;
}

// He stretches for the ball when he turns away with it.
const soleReach = ({ stretched }) => stretched ? { farthest: limits.sole.stretched, leg: limits.farthest.stretched, across: limits.sole.across } : { farthest: limits.sole.farthest, leg: limits.farthest.sole, across: limits.across };

const isBeforeHim = ({ ahead }, { slack, farthest }) => ahead > limits.sole.nearest / slack && ahead < farthest * slack;

const isBesideHim = ({ ahead, outward }, slack) => outward > limits.sole.beside / slack && ahead > -limits.sole.behind * slack && ahead <= limits.sole.nearest;

// A man who runs on does not roll the ball along under his sole: he stops it or takes it back with that, or he stops himself.
const holdsBack = (path, { after, push }) => path.brakes || path.velocityAt(after).length() < limits.sole.slowSpeed || push.dot(path.bodyAt(after)) < 0;

const toeAt = (path, { style, after, met, push }) => met.clone().sub(path.positionAt(after)).setY(0).addScaledVector(push, -TOE_FROM_BALL[style]);

// How far from straight ahead a push goes, positive towards his other foot.
const pushedInwards = ({ side, push }, direction) => Math.atan2(-push.dot(leftOf(direction)) * sideSign[side], push.dot(direction));

/* A boot that is beside the ball already does not go through it to the other side. */
export function hasToCross(toe, { style, ball, push }) {
  if (!toe || style === 'sole') return false;
  const off = toe.clone().sub(ball.position).setY(0);
  return off.length() < limits.crossMetres[style] && off.dot(push) > limits.besideMetres;
}

/* Which way a boot looks that plays the ball: straight ahead for a push ahead, and for one to the side so that the inside or
   the outside of it is square to the way the ball goes, as far as he turns his foot in or out for that. */
export function bootFacing(heading, { side, push }) {
  const inwards = pushedInwards({ side, push }, new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading))), [straight, sideways] = limits.sideRadians;
  const turned = clamp(inwards - Math.sign(inwards) * SQUARE, -limits.turnsRadians, limits.turnsRadians) * smoothstep(Math.abs(inwards), straight, sideways);
  return heading - turned * sideSign[side];
}

export const leftOf = direction => new THREE.Vector3(direction.z, 0, -direction.x);
