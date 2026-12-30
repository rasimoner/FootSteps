import { Vector3 } from 'three';
import { careerScreenDirection } from './career-screen-direction.js';

const onScreen = new Vector3(), STEP_METRES = 0.01;

/* The player's pass as he sees it: his thumb points at a man on the screen, not on a map. `passAim` is the same way on the grass, and
   `picture` how the grass looks to him, so that the match can tell whom he means. */
export function createPassPointer() {
  let view = null;
  return {
    onScreen: input => view ? aimOnScreen(input, view) : input,
    draw({ frame, selected, camera }, session) {
      const canPass = selected && frame.phase === 'playing' && !session.defending && (!session.waiting || session.waiting === 'throwIn');
      view = canPass ? { position: (comingMan(frame, session) ?? selected).position, camera } : null;
    },
    clear() { view = null; },
  };
}

// While a pass is on its way the thumb is about where the man it comes to will play it on.
function comingMan({ players }, { simulation: { ball: { flight } }, team }) {
  return flight?.teamId === team.id ? players.find(({ id }) => id === flight.toId) : null;
}

function aimOnScreen(input, { position, camera }) {
  const { x, y } = careerScreenDirection({ x: input.x, y: input.y }, position, camera), passAim = { x, y, picture: pictureOfGrass(position, camera) }, { preparing } = input;
  return { ...input, passAim, ...(preparing?.action === 'pass' ? { preparing: { ...preparing, ...passAim } } : {}) };
}

// How far and which way a metre along the pitch, and one across it, go on the screen: to the right and down, as the thumb does.
function pictureOfGrass(position, camera) {
  const from = placeOnScreen(position, camera), along = placeOnScreen({ ...position, x: position.x + STEP_METRES }, camera), across = placeOnScreen({ ...position, z: position.z + STEP_METRES }, camera);
  const way = to => ({ x: (to.x - from.x) / STEP_METRES, y: (to.y - from.y) / STEP_METRES });
  return { x: way(along), y: way(across) };
}

function placeOnScreen({ x, z }, camera) {
  onScreen.set(x, 0, z).project(camera);
  return { x: onScreen.x * camera.aspect, y: -onScreen.y };
}
