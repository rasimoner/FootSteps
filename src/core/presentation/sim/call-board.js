import { Vector3 } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { isStrikeNear } from '../../match/strike-near.js';

const { shownMilliseconds, waitsMilliseconds, keepsOffPixels, bodyHeights } = SIM_VIEW_DATA.calls, PLACES = ['above', 'below'];

/* The few words over the pitch: what the player has just asked for, and what his team has done well. They stand above the play or below it, wherever they
   cover neither the ball nor the men about it. Praise waits while somebody is about to strike the ball and is left unsaid when that takes too long. */
export function createCallBoard(node, now = () => performance.now()) {
  let said = null;
  const isOver = () => said.shown >= shownMilliseconds || said.isPraise && now() - said.at > waitsMilliseconds;
  function put(text, isPraise) {
    said = { at: now(), drawnAt: now(), shown: 0, isPraise };
    node.textContent = text;
    node.hidden = isPraise;
  }
  function draw(picture, { simulation }) {
    if (!said) return;
    if (!node.hidden) said.shown += now() - said.drawnAt;
    said.drawnAt = now();
    if (isOver()) { clear(); return; }
    node.hidden = said.isPraise && isStrikeNear(simulation) || !standsClear(node, picture);
  }
  function clear() { said = null; node.hidden = true; }
  return { answer: text => put(text, false), praise: text => put(text, true), draw, clear };
}

// Moves the words to where they cover nothing, and says whether there is such a place.
function standsClear(node, picture) {
  node.hidden = false;
  const game = node.parentElement.getBoundingClientRect(), points = pointsToKeepFree(picture).map(point => onScreen(point, { camera: picture.camera, game }));
  const current = node.dataset.place ?? PLACES[0];
  return [current, ...PLACES.filter(place => place !== current)].some(place => {
    node.dataset.place = place;
    const box = node.getBoundingClientRect();
    return !points.some(point => isCovered(point, box));
  });
}

// The ball, and from his feet to his head the man who has it and the one whom the player plays.
function pointsToKeepFree({ frame, selected, shownBall }) {
  const men = [selected, frame.players.find(({ id }) => id === frame.ball.ownerId)].filter(Boolean);
  return [shownBall, ...men.flatMap(({ position }) => bodyHeights.map(height => ({ x: position.x, y: height, z: position.z })))];
}

const projected = new Vector3();

function onScreen(point, { camera, game }) {
  const { x, y } = projected.copy(point).project(camera);
  return { x: game.left + (1 + x) / 2 * game.width, y: game.top + (1 - y) / 2 * game.height };
}

const isCovered = ({ x, y }, { left, right, top, bottom }) => x > left - keepsOffPixels && x < right + keepsOffPixels && y > top - keepsOffPixels && y < bottom + keepsOffPixels;
