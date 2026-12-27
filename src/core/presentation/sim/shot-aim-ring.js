import { Vector3 } from 'three';
import SANTRA_DATA from '../../../data/santra.json';
import { simulationWorldPoint } from './scene-frame.js';
import './shot-aim-ring.css';

const { smallestMetres, corners, screenEdge } = SANTRA_DATA.playerShot.ring, FULL_TURN = 2 * Math.PI;
const point = new Vector3();

/* A ring painted on the mouth of the goal: its middle is where the player aims, its size how far the ball may stray. It turns red once the
   ball may go over the bar. When the goal is out of the picture it waits at the edge. A shot that is meant to bend shows the way it takes. */
export function createShotAimRing(container) {
  container.insertAdjacentHTML('beforeend', '<svg class="sim-shot-aim" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true" hidden><polyline/><polygon/><polygon/></svg>');
  const ring = container.querySelector('.sim-shot-aim'), outlines = ring.querySelectorAll('polygon'), way = ring.querySelector('polyline');
  function clear() { ring.toggleAttribute('hidden', true); }
  function draw(shot, camera) {
    if (!shot) { clear(); return; }
    ring.toggleAttribute('hidden', false);
    ring.dataset.over = String(shot.mayGoOver);
    const points = drawnPoints(ringOnScreen(shot, camera));
    for (const outline of outlines) outline.setAttribute('points', points);
    way.setAttribute('points', drawnPoints(shot.bend.map(place => onScreen(place, camera))));
  }
  return { draw, clear };
}

const drawnPoints = places => places.map(({ x, y }) => `${x.toFixed(4)},${(-y).toFixed(4)}`).join(' ');

export function ringOnScreen(shot, camera) {
  const middle = onScreen(shot, camera), outside = value => Math.max(-screenEdge, Math.min(screenEdge, value)) - value;
  const aside = { x: outside(middle.x), y: outside(middle.y) }, radius = Math.max(smallestMetres, shot.strayMetres);
  return Array.from({ length: corners }, (_, index) => {
    const angle = FULL_TURN * index / corners, { x, y } = onScreen({ ...shot, y: shot.y + radius * Math.cos(angle), height: Math.max(0, shot.height + radius * Math.sin(angle)) }, camera);
    return { x: x + aside.x, y: y + aside.y };
  });
}

function onScreen({ x, y, height }, camera) {
  point.copy(simulationWorldPoint({ x, y }, height)).project(camera);
  return { x: point.x, y: point.y };
}
