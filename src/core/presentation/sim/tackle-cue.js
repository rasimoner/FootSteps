import { Vector3 } from 'three';
import PLAYER_DEFENCE from '../../../data/player-defence.json';
import { isOnHisFeet } from '../../sim/duel-state.js';
import { tackleMoment } from '../../sim/tackle-moment.js';
import './tackle-cue.css';

const { radiusMetres, corners } = PLAYER_DEFENCE.cue, point = new Vector3();

/* A ring on the grass round the ball that the man in the player's hand could take: whole and bright while a foot put in now gets it cleanly,
   broken while the other man's legs are in the way or he would come from behind, thin while he is not near enough. The button he puts his foot
   in with lights up with it. */
export function createTackleCue(container, button) {
  container.insertAdjacentHTML('beforeend', '<svg class="sim-tackle-cue" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true" hidden><polygon/><polygon/></svg>');
  const cue = container.querySelector('.sim-tackle-cue'), rings = cue.querySelectorAll('polygon'), looked = { tick: null, moment: null };
  function show(moment) {
    cue.toggleAttribute('hidden', !moment);
    button.dataset.moment = cue.dataset.moment = moment ?? '';
  }
  return {
    draw({ frame, camera }, session) {
      const moment = frame.phase === 'playing' ? momentNow(session, looked) : null;
      show(moment);
      if (moment) for (const ring of rings) ring.setAttribute('points', ringOnScreen(frame.ball.position, camera));
    },
    clear() { show(null); },
  };
}

// It changes with the match, not with every picture of it.
function momentNow({ simulation, selectedId, defending, waiting }, looked) {
  if (looked.simulation === simulation && looked.tick === simulation.tick && looked.selectedId === selectedId) return looked.moment;
  const man = simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === selectedId);
  const canTackle = defending && !waiting && man && isOnHisFeet(man) && !man.duel.tackle && man.duel.nextTackleTick <= simulation.tick;
  return Object.assign(looked, { simulation, tick: simulation.tick, selectedId, moment: canTackle ? tackleMoment(simulation, man) : null }).moment;
}

function ringOnScreen({ x, z }, camera) {
  return Array.from({ length: corners }, (_, index) => {
    const angle = index / corners * 2 * Math.PI;
    point.set(x + radiusMetres * Math.cos(angle), 0, z + radiusMetres * Math.sin(angle)).project(camera);
    return `${point.x.toFixed(4)},${(-point.y).toFixed(4)}`;
  }).join(' ');
}
