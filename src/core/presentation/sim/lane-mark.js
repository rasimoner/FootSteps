import { Vector3 } from 'three';
import PLAYER_DEFENCE from '../../../data/player-defence.json';
import { closedLanes } from '../../match/closed-lanes.js';
import './lane-mark.css';

const { barMetres, most } = PLAYER_DEFENCE.lane, point = new Vector3();

/* While a team-mate presses for him the player sees which passes he closes himself: a broken line on the grass from the ball to the man it would
   go to, and a bar across it where his own man stands. */
export function createLaneMark(container) {
  container.insertAdjacentHTML('beforeend', `<svg class="sim-lane-mark" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true" hidden>${'<polyline/><polyline/>'.repeat(most)}</svg>`);
  const mark = container.querySelector('.sim-lane-mark'), lines = mark.querySelectorAll('polyline');
  return {
    draw({ frame, camera }, session) {
      const lanes = frame.phase === 'playing' ? lanesOf(session).map(lane => laneOnScreen(lane, { frame, camera })).filter(Boolean) : [];
      mark.toggleAttribute('hidden', !lanes.length);
      for (let index = 0; index < most; index++) drawLane([lines[2 * index], lines[2 * index + 1]], lanes[index]);
    },
    clear() { mark.toggleAttribute('hidden', true); },
  };
}

function lanesOf({ simulation, team, selectedId, helperId, defending }) {
  const man = defending && helperId != null && team.players.find(({ id }) => id === selectedId);
  return man ? closedLanes(simulation, man) : [];
}

function drawLane([way, bar], lane) {
  way.setAttribute('points', lane?.way ?? '');
  bar.setAttribute('points', lane?.bar ?? '');
}

function laneOnScreen({ receiverId, at }, { frame, camera }) {
  const receiver = frame.players.find(({ id }) => id === receiverId), { ball: { position: ball } } = frame;
  if (!receiver) return null;
  const length = Math.hypot(receiver.position.x - ball.x, receiver.position.z - ball.z) || 1, aside = { x: -(receiver.position.z - ball.z) / length * barMetres, z: (receiver.position.x - ball.x) / length * barMetres };
  const way = pointsOnScreen([ball, receiver.position], camera), bar = pointsOnScreen([{ x: at.x - aside.x, z: at.y - aside.z }, { x: at.x + aside.x, z: at.y + aside.z }], camera);
  return way && bar && { way, bar };
}

// Nothing when one of them is behind the eye: a line to there would go right across the picture.
function pointsOnScreen(places, camera) {
  const seen = places.map(({ x, z }) => {
    point.set(x, 0, z).applyMatrix4(camera.matrixWorldInverse);
    if (point.z >= 0) return null;
    point.applyMatrix4(camera.projectionMatrix);
    return `${point.x.toFixed(4)},${(-point.y).toFixed(4)}`;
  });
  return seen.includes(null) ? null : seen.join(' ');
}
