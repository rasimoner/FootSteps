import { Vector3 } from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import PLAYER_DEFENCE from '../../../data/player-defence.json';
import { isOnHisFeet } from '../../sim/duel-state.js';
import { tackleMoment } from '../../sim/tackle-moment.js';
import './tackle-cue.css';

const { radiusMetres, corners, steadySeconds, fadeSeconds } = PLAYER_DEFENCE.cue, point = new Vector3();
const ticksIn = seconds => Math.round(seconds / MATCH_SIM_DATA.clock.stepSeconds), STEADY_TICKS = ticksIn(steadySeconds), FADE_TICKS = ticksIn(fadeSeconds);
const NOTHING = { isOpen: false, isShown: false, since: -Infinity, shownTick: -Infinity };

/* A thin ring on the grass round the ball as it is drawn, for as long as a foot that the man in the player's hand puts in now gets it cleanly, and for nothing
   else. The button he puts his foot in with lights up with it. */
export function createTackleCue(container, button) {
  container.insertAdjacentHTML('beforeend', '<svg class="sim-tackle-cue" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true"><polygon/></svg>');
  const cue = container.querySelector('.sim-tackle-cue'), ring = cue.querySelector('polygon');
  cue.style.transitionDuration = `${fadeSeconds}s`;
  let seen = NOTHING;
  const show = isShown => { button.dataset.moment = cue.dataset.moment = isShown ? 'open' : ''; };
  return {
    draw({ frame, shownBall, camera }, session) {
      seen = follow(seen, session, frame.phase === 'playing');
      show(seen.isShown);
      if (seen.isShown || seen.tick - seen.shownTick <= FADE_TICKS) ring.setAttribute('points', ringOnScreen(shownBall, camera));
    },
    clear() { seen = NOTHING; show(false); },
  };
}

// It changes with the match, not with every picture of it.
function follow(seen, session, isPlaying) {
  const { simulation, selectedId, defending, waiting } = session, { tick } = simulation, isSameMan = seen.simulation === simulation && seen.selectedId === selectedId;
  if (isSameMan && seen.tick === tick) return seen;
  const isOpen = isPlaying && defending && !waiting && isOpenFor(simulation, selectedId);
  return { simulation, selectedId, tick, ...steadied(isSameMan ? seen : { ...NOTHING, shownTick: seen.shownTick }, isOpen, tick) };
}

// Only a moment that lasts is shown: one step of the ball under a boot would have the ring flash.
function steadied({ isOpen: wasOpen, isShown: wasShown, since, shownTick }, isOpen, tick) {
  const changedTick = isOpen === wasOpen ? since : tick, isShown = tick - changedTick >= STEADY_TICKS ? isOpen : wasShown;
  return { isOpen, isShown, since: changedTick, shownTick: isShown ? tick : shownTick };
}

function isOpenFor(simulation, selectedId) {
  const man = simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === selectedId);
  return !!man && isOnHisFeet(man) && !man.duel.tackle && man.duel.nextTackleTick <= simulation.tick && tackleMoment(simulation, man) === 'open';
}

function ringOnScreen({ x, z }, camera) {
  return Array.from({ length: corners }, (_, index) => {
    const angle = index / corners * 2 * Math.PI;
    point.set(x + radiusMetres * Math.cos(angle), 0, z + radiusMetres * Math.sin(angle)).project(camera);
    return `${point.x.toFixed(4)},${(-point.y).toFixed(4)}`;
  }).join(' ');
}
