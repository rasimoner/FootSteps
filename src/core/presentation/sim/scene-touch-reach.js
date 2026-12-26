import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import { sizeOf } from '../match3d/newview/rig.js';

const { reach: limits } = DRIBBLE_VIEW, { clamp, smoothstep } = THREE.MathUtils, SQUARE = Math.PI / 2;
const HIP_ACROSS = 0.085, TOE_AHEAD = 0.1, BOOT_BEHIND_BALL = 0.2, sideSign = { Left: 1, Right: -1 };

/* How much of its reach a leg needs for a touch, 1 being all of it, and Infinity for one no man plays with that boot: he
   would have to reach behind him, across himself, or over a ball he stands above. `slack` is how much further a touch may
   go that he has begun already. */
export function stretchTo(path, touch, slack = 1) {
  const direction = path.bodyAt(touch.after), size = sizeOf(path.actor), toe = toeAt(path, touch), ahead = toe.dot(direction) / size, outward = toe.dot(leftOf(direction)) * sideSign[touch.side];
  if (outward < -limits.across * slack || !(touch.style === 'sole' ? isBeforeHim(ahead, slack) && holdsBack(path, touch) : Math.abs(pushedInwards(touch, direction)) < limits.pushRadians * slack)) return Infinity;
  const hip = leftOf(direction).multiplyScalar(sideSign[touch.side] * HIP_ACROSS * size);
  return toe.sub(hip).addScaledVector(direction, -TOE_AHEAD * size).length() / (limits.farthest[touch.style] * size * slack);
}

const isBeforeHim = (ahead, slack) => ahead > limits.sole.nearest / slack && ahead < limits.sole.farthest * slack;

// A man who runs on does not roll the ball along under his sole: he stops it or takes it back with that.
const holdsBack = (path, { after, push }) => path.velocityAt(after).length() < limits.sole.slowSpeed || push.dot(path.bodyAt(after)) < 0;

const toeAt = (path, { style, after, met, push }) => met.clone().sub(path.positionAt(after)).setY(0).addScaledVector(push, style === 'low' ? -BOOT_BEHIND_BALL : 0);

// How far from straight ahead a push goes, positive towards his other foot.
const pushedInwards = ({ side, push }, direction) => Math.atan2(-push.dot(leftOf(direction)) * sideSign[side], push.dot(direction));

/* A boot that is beside the ball already does not go through it to the other side. */
export function hasToCross(toe, { style, ball, push }) {
  if (!toe || style === 'sole') return false;
  const off = toe.clone().sub(ball.position).setY(0);
  return off.length() < limits.crossMetres && off.dot(push) > limits.besideMetres;
}

/* Which way a boot looks that plays the ball: straight ahead for a push ahead, and for one to the side so that the inside or
   the outside of it is square to the way the ball goes, as far as he turns his foot in or out for that. */
export function bootFacing(heading, { side, push }) {
  const inwards = pushedInwards({ side, push }, new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading))), [straight, sideways] = limits.sideRadians;
  const turned = clamp(inwards - Math.sign(inwards) * SQUARE, -limits.turnsRadians, limits.turnsRadians) * smoothstep(Math.abs(inwards), straight, sideways);
  return heading - turned * sideSign[side];
}

export const leftOf = direction => new THREE.Vector3(direction.z, 0, -direction.x);
