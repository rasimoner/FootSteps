import { Vector3 } from 'three';
import PASS_DATA from '../../../data/player-passes.json';
import { activeStrike } from '../../sim/strike-process.js';
import './pass-mark.css';

const { radiusMetres, corners, arcDegrees, screenEdge, bodyHeights: HEIGHTS } = PASS_DATA.mark, RADIANS = Math.PI / 180, ARROW_POINTS = '-3,-6 4,0 -3,6';
const point = new Vector3(), eye = new Vector3(), look = new Vector3();

/* A bow on the grass before the feet of the man the pass goes to, from the press of the button until the ball is with him. Its colour says
   how good the pass is: free, tight, closed or to a man who stands offside. When nothing of him is in the picture a small arrow in the same
   colour shows at its edge which way he is. */
export function createPassMark(container) {
  container.insertAdjacentHTML('beforeend', `<svg class="sim-pass-mark" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true" hidden><polyline/><polyline/></svg>
    <svg class="sim-pass-arrow" viewBox="-10 -10 20 20" aria-hidden="true" hidden><polyline points="${ARROW_POINTS}"/><polyline points="${ARROW_POINTS}"/></svg>`);
  const bow = container.querySelector('.sim-pass-mark'), arrow = container.querySelector('.sim-pass-arrow'), lines = bow.querySelectorAll('polyline');
  let meant = null;
  function show(shown) { for (const mark of [bow, arrow]) mark.toggleAttribute('hidden', mark !== shown); }
  function clear() { meant = null; show(null); }
  return {
    draw({ frame, camera }, session) {
      meant = passShown(session, meant);
      const receiver = frame.phase === 'playing' && isMarkedNow(session) && meant ? frame.players.find(({ id }) => id === meant.receiverId) : null;
      if (!receiver) { clear(); return; }
      const place = meant.place ? { x: meant.place.x, z: meant.place.y } : receiver.position, shown = isInPicture(place, camera) ? bow : arrow;
      show(shown);
      shown.dataset.outlook = meant.outlook;
      if (shown === arrow) Object.assign(arrow.style, arrowAtEdge(frame.ball.position, place, camera));
      else drawBow(lines, bowOnScreen(place, camera));
    },
    clear,
  };
}

// A throw is aimed at a man too, and a corner at the place he runs to, also while the match waits for it.
const isMarkedNow = ({ waiting }) => !waiting || waiting === 'throwIn' || waiting === 'corner';

function drawBow(lines, bow) {
  const points = bow.map(({ x, y }) => `${x.toFixed(4)},${(-y).toFixed(4)}`).join(' ');
  for (const line of lines) line.setAttribute('points', points);
}

const isInPicture = ({ x, z }, camera) => HEIGHTS.some(height => {
  point.set(x, height, z).applyMatrix4(camera.matrixWorldInverse);
  if (point.z >= 0) return false;
  point.applyMatrix4(camera.projectionMatrix);
  return Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1;
});

// Where the way from the ball to him leaves the picture, and which way it goes on there.
function arrowAtEdge(ball, position, camera) {
  const from = withinEdge(onScreen(ball, camera)), to = onScreen(inFrontOfEye(position, camera), camera), way = { x: to.x - from.x, y: to.y - from.y };
  const share = Math.min(1, ...['x', 'y'].filter(axis => way[axis]).map(axis => (Math.sign(way[axis]) * screenEdge - from[axis]) / way[axis]));
  return { left: `${50 * (1 + from.x + way.x * share)}%`, top: `${50 * (1 - from.y - way.y * share)}%`, rotate: `${Math.atan2(-way.y, way.x * camera.aspect) / RADIANS}deg` };
}

// The pass he is asked for now, or else the last one while the boot is on its way to it and the ball on its way to the man.
function passShown({ simulation: { ball }, meantPass }, last) {
  if (meantPass) return meantPass;
  return last && (activeStrike(ball)?.action === 'pass' || ball.flight?.toId === last.receiverId) ? last : null;
}

// The part of the ring round him that is nearer to the eye than his feet, so that it hides nothing of him.
export function bowOnScreen(position, camera) {
  const { x, z } = inFrontOfEye(position, camera), towardsEye = Math.atan2(eye.z - z, eye.x - x);
  const bow = Array.from({ length: corners }, (_, index) => {
    const angle = towardsEye + (index / (corners - 1) - 0.5) * arcDegrees * RADIANS;
    return onScreen({ x: x + radiusMetres * Math.cos(angle), z: z + radiusMetres * Math.sin(angle) }, camera);
  });
  const middle = onScreen({ x, z }, camera), aside = { x: outside(middle.x), y: outside(middle.y) };
  return bow.map(place => ({ x: place.x + aside.x, y: place.y + aside.y }));
}

/* One who is nearer than the grass at the lower edge, or even behind the eye, is shown on that edge: beyond it the picture turns over
   and his bow would go right across it. */
function inFrontOfEye({ x, z }, camera) {
  eye.setFromMatrixPosition(camera.matrixWorld);
  camera.getWorldDirection(look);
  const level = Math.hypot(look.x, look.z), ahead = { x: look.x / level, z: look.z / level };
  const downToEdge = Math.atan2(-look.y, level) + Math.atan(screenEdge * Math.tan(camera.fov * RADIANS / 2));
  const missing = Math.max(0, eye.y / Math.tan(downToEdge) - (x - eye.x) * ahead.x - (z - eye.z) * ahead.z);
  return { x: x + ahead.x * missing, z: z + ahead.z * missing };
}

const inside = value => Math.max(-screenEdge, Math.min(screenEdge, value)), outside = value => inside(value) - value;
const withinEdge = ({ x, y }) => ({ x: inside(x), y: inside(y) });

function onScreen({ x, z }, camera) {
  point.set(x, 0, z).project(camera);
  return { x: point.x, y: point.y };
}
