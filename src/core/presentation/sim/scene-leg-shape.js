import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { turnOf } from '../match3d/newview/leg-reach.js';
import { boneOffset, sizeOf } from '../match3d/newview/rig.js';

const { blocks, shin, calf } = DRIBBLE_VIEW.leg, { radius } = MATCH_SIM_DATA.ball, { clamp } = THREE.MathUtils, TRIES = 4, across = new THREE.Vector3();

// A leg as the last picture has it, from the knee down.
export function drawnLeg(actor, side) {
  const place = part => new THREE.Vector3().setFromMatrixPosition(actor.bones[side + part].matrixWorld);
  const [boot, front] = ['Foot', 'ToeBase'].map(part => turnOf(actor.bones[side + part], new THREE.Quaternion()));
  return { side, size: sizeOf(actor), toe: place('ToeBase'), boot, front, ankle: place('Foot'), knee: place('Leg') };
}

// The same leg with its boot somewhere else.
export function movedLeg(actor, side, { toe, boot }) {
  const drawn = drawnLeg(actor, side), ankle = boneOffset(actor, `${side}ToeBase`).applyQuaternion(boot).negate().add(toe);
  return { ...drawn, toe, boot, front: boot, ankle, knee: drawn.knee.sub(drawn.ankle).add(ankle) };
}

/* How far the ball is from the surface of a leg, less than nothing when it is inside, and which way the leg lies from
   the ball. The boot is four rounded blocks, of which the first bends with the toes, the shin and the calf behind it are
   round bars; all measured on the mesh the phone draws. */
export function ballGap(leg, ball) {
  const [toes, ...rest] = blocks, nearest = [fromBlock({ ...leg, boot: leg.front }, ball, toes), ...rest.map(block => fromBlock(leg, ball, block)), ...shinAndCalf(leg).map(bar => fromBar(bar, ball))].reduce((best, part) => part.distance < best.distance ? part : best);
  return { gap: nearest.distance - radius, away: nearest.away };
}

function fromBlock({ side, size, toe, boot }, ball, { from, to, round }) {
  const mirror = side === 'Left' ? 1 : -1, local = ball.clone().sub(toe).applyQuaternion(boot.clone().invert()).divideScalar(size);
  local.x *= mirror;
  const way = new THREE.Vector3(clamp(local.x, from[0], to[0]), clamp(local.y, from[1], to[1]), clamp(local.z, from[2], to[2])).sub(local), length = way.length();
  way.x *= mirror;
  return { distance: (length - round) * size, away: length > 0 ? way.divideScalar(length).applyQuaternion(boot) : new THREE.Vector3(0, 1, 0) };
}

function shinAndCalf({ side, size, boot, ankle, knee }) {
  const up = knee.clone().sub(ankle).normalize(), back = up.clone().cross(across.set(1, 0, 0).applyQuaternion(boot)).normalize(), [x, y, z] = shin.offset;
  const front = new THREE.Vector3(side === 'Left' ? x : -x, y, z).multiplyScalar(size).applyQuaternion(boot).add(ankle), behind = ankle.clone().addScaledVector(back, calf.behind * size);
  return [{ from: front, to: front.clone().addScaledVector(up, shin.length * size), round: shin.round * size },
    { from: behind.clone().addScaledVector(up, calf.heights[0] * size), to: behind.addScaledVector(up, calf.heights[1] * size), round: calf.round * size }];
}

function fromBar({ from, to, round }, ball) {
  const way = new THREE.Line3(from, to).closestPointToPoint(ball, true, new THREE.Vector3()).sub(ball), length = way.length();
  return { distance: length - round, away: length > 0 ? way.divideScalar(length) : new THREE.Vector3(0, 1, 0) };
}

/* Where the toe goes so that the leg is `gap` off the ball: the shortest way out of it, over the ball or beside it but
   never into the grass. */
export function toeOffBall(leg, ball, gap) {
  const toe = leg.toe.clone(), moved = { ...leg, toe, ankle: leg.ankle.clone(), knee: leg.knee.clone() };
  for (let count = 0; count < TRIES; count++) {
    const { gap: found, away } = ballGap(moved, ball);
    if (found >= gap) break;
    const shift = away.y >= 0 ? away.multiplyScalar(gap - found) : alongGrass(away.multiplyScalar(found + radius), gap + radius);
    for (const point of [moved.toe, moved.ankle, moved.knee]) point.add(shift);
  }
  return toe;
}

// From a place under the belly of the ball the way out is along the grass, until it is `distance` off its middle.
function alongGrass(way, distance) {
  const flat = Math.hypot(way.x, way.z), wanted = Math.sqrt(Math.max(0, distance ** 2 - way.y ** 2));
  return flat > 0 ? way.setY(0).multiplyScalar(wanted / flat - 1) : way.set(0, distance, 0);
}

/* Where the toe is when that boot just meets the ball, coming to it along `push`, the way it sends the ball. */
export function toeAtBall(leg, ball, push) {
  const toe = leg.toe.clone(), moved = { ...leg, toe, ankle: leg.ankle.clone(), knee: leg.knee.clone() };
  for (let count = 0; count < TRIES; count++) {
    const shift = push.clone().multiplyScalar(ballGap(moved, ball).gap);
    for (const point of [moved.toe, moved.ankle, moved.knee]) point.add(shift);
  }
  return toe;
}
