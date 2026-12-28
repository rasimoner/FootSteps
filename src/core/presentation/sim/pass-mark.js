import { Vector3 } from 'three';
import PASS_DATA from '../../../data/player-passes.json';
import { activeStrike } from '../../sim/strike-process.js';
import './pass-mark.css';

const { radiusMetres, corners, arcDegrees, screenEdge } = PASS_DATA.mark, RADIANS = Math.PI / 180;
const point = new Vector3(), eye = new Vector3(), look = new Vector3();

/* A bow on the grass before the feet of the man the pass goes to, from the press of the button until the ball is with him. Its colour says
   how good the pass is: free, tight, closed or to a man who stands offside. When he is out of the picture it waits at the edge. */
export function createPassMark(container) {
  container.insertAdjacentHTML('beforeend', '<svg class="sim-pass-mark" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true" hidden><polyline/><polyline/></svg>');
  const mark = container.querySelector('.sim-pass-mark'), lines = mark.querySelectorAll('polyline');
  let meant = null;
  function clear() { meant = null; mark.toggleAttribute('hidden', true); }
  return {
    draw({ frame, camera }, session) {
      meant = passShown(session, meant);
      const receiver = frame.phase === 'playing' && !session.waiting && meant ? frame.players.find(({ id }) => id === meant.receiverId) : null;
      if (!receiver) { clear(); return; }
      mark.toggleAttribute('hidden', false);
      mark.dataset.outlook = meant.outlook;
      const points = bowOnScreen(receiver.position, camera).map(({ x, y }) => `${x.toFixed(4)},${(-y).toFixed(4)}`).join(' ');
      for (const line of lines) line.setAttribute('points', points);
    },
    clear,
  };
}

// The pass he is asked for now, or else the last one while the boot is on its way to it and the ball on its way to the man.
function passShown({ simulation: { ball }, meantPass }, last) {
  if (meantPass) return meantPass;
  return last && (activeStrike(ball)?.action === 'pass' || ball.flight?.toId === last.receiverId) ? last : null;
}

// The part of the ring round him that is nearer to the eye than his feet, so that it hides nothing of him.
export function bowOnScreen(position, camera) {
  eye.setFromMatrixPosition(camera.matrixWorld);
  const { x, z } = inFrontOfEye(position, camera), towardsEye = Math.atan2(eye.z - z, eye.x - x);
  const bow = Array.from({ length: corners }, (_, index) => {
    const angle = towardsEye + (index / (corners - 1) - 0.5) * arcDegrees * RADIANS;
    return onScreen({ x: x + radiusMetres * Math.cos(angle), z: z + radiusMetres * Math.sin(angle) }, camera);
  });
  const middle = onScreen({ x, z }, camera), aside = { x: outside(middle.x), y: outside(middle.y) };
  return bow.map(place => ({ x: place.x + aside.x, y: place.y + aside.y }));
}

/* One who is nearer than the grass at the lower edge, or even behind the eye, has his bow on that edge: beyond it the picture turns over
   and the bow would go right across it. */
function inFrontOfEye({ x, z }, camera) {
  camera.getWorldDirection(look);
  const level = Math.hypot(look.x, look.z), ahead = { x: look.x / level, z: look.z / level };
  const downToEdge = Math.atan2(-look.y, level) + Math.atan(screenEdge * Math.tan(camera.fov * RADIANS / 2));
  const missing = Math.max(0, eye.y / Math.tan(downToEdge) - (x - eye.x) * ahead.x - (z - eye.z) * ahead.z);
  return { x: x + ahead.x * missing, z: z + ahead.z * missing };
}

const outside = value => Math.max(-screenEdge, Math.min(screenEdge, value)) - value;

function onScreen({ x, z }, camera) {
  point.set(x, 0, z).project(camera);
  return { x: point.x, y: point.y };
}
