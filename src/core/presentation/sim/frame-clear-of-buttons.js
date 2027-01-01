import { MathUtils, Vector3 } from 'three';
import { turnTo } from './turn-to.js';

const { clamp, degToRad, radToDeg } = MathUtils, ROUNDS = 3;

/* How a camera at `position` turns and zooms so that what `must` be seen stands in the part of the picture that no button covers, with as much of what he would
   `wish` to see as there is still room for. The edges of `clear` go from -1 to 1, as those of the picture do. */
export function frameClearOfButtons(position, { must, wish }, { aspect, clear, fov }) {
  const width = aspect * (clear.right - clear.left), height = clear.high - clear.low, [closest, widest] = [fov.least, fov.most].map(halfTangent);
  let turn = turnTo(middleOf(must), position), tangent = widest;
  // Every turn changes a little how the points lie in the picture.
  for (let round = 0; round < ROUNDS; round++) {
    const [needed, wished] = [must, wish].map(points => points.map(point => onPicture(point, { position, turn })));
    const across = reach(needed.map(({ x }) => x), wished.map(({ x }) => x), widest * width), upward = reach(needed.map(({ y }) => y), wished.map(({ y }) => y), widest * height);
    tangent = clamp(Math.max((across.to - across.from) / width, (upward.to - upward.from) / height), closest, widest);
    const ahead = new Vector3(centreOf(across) - (clear.left + clear.right) / 2 * tangent * aspect, centreOf(upward) - (clear.low + clear.high) / 2 * tangent, -1);
    turn = turnTo(ahead.applyQuaternion(turn).add(position), position);
  }
  return { turn, fov: radToDeg(Math.atan(tangent)) * 2 };
}

const halfTangent = degrees => Math.tan(degToRad(degrees / 2));
const centreOf = ({ from, to }) => (from + to) / 2;
const middleOf = points => points.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(points.length);

// On the plane one metre before the camera.
function onPicture(point, { position, turn }) {
  const { x, y, z } = point.clone().sub(position).applyQuaternion(turn.clone().invert());
  return { x: x / -z, y: y / -z };
}

// From the first to the last of what is needed, and out to what is wished for as far as `room` goes.
function reach(needed, wished, room) {
  const first = Math.min(...needed), last = Math.max(...needed), from = Math.min(first, Math.max(Math.min(...wished), last - room));
  return { from, to: Math.max(last, Math.min(Math.max(...wished), from + room)) };
}
