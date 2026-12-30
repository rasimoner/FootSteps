import { Vector3 } from 'three';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import PLAYER_DEFENCE from '../../../data/player-defence.json';
import { showsOpening } from '../../sim/foot-timing.js';
import { buzz } from './phone-buzz.js';
import './tackle-cue.css';

const { widthPixels, corners, steadySeconds, fadeSeconds, buzzMilliseconds, buzzAgainSeconds } = PLAYER_DEFENCE.cue, SMALL_METRES = 0.25, point = new Vector3();
const ticksIn = seconds => Math.round(seconds / MATCH_SIM_DATA.clock.stepSeconds), STEADY_TICKS = ticksIn(steadySeconds), FADE_TICKS = ticksIn(fadeSeconds), BUZZ_AGAIN_TICKS = ticksIn(buzzAgainSeconds);
const NOTHING = { isShown: false, toldTick: -Infinity, shownTick: -Infinity };

/* A thin ring on the grass round the ball as it is drawn, for as long as the match says that a foot of the man in the player's hand gets it cleanly, and for nothing
   else. The button he puts his foot in with lights up with it, and the phone trembles for an instant. */
export function createTackleCue(container, button) {
  container.insertAdjacentHTML('beforeend', '<svg class="sim-tackle-cue" viewBox="-1 -1 2 2" preserveAspectRatio="none" aria-hidden="true"><polygon/></svg>');
  const cue = container.querySelector('.sim-tackle-cue'), ring = cue.querySelector('polygon');
  cue.style.transitionDuration = `${fadeSeconds}s`;
  let seen = NOTHING, halfWidth = 0;
  const show = isShown => { button.dataset.moment = cue.dataset.moment = isShown ? 'open' : ''; };
  function lightUp({ shownTick }) {
    halfWidth = widthPixels / container.clientWidth;
    if (seen.tick - shownTick > BUZZ_AGAIN_TICKS) buzz(buzzMilliseconds);
  }
  return {
    draw({ frame, shownBall, camera }, session) {
      const before = seen;
      seen = follow(before, session, frame.phase === 'playing');
      if (seen.isShown && !before.isShown) lightUp(before);
      show(seen.isShown);
      if (seen.tick - seen.shownTick <= FADE_TICKS) ring.setAttribute('points', ringOnScreen(shownBall, camera, halfWidth));
    },
    clear() { seen = NOTHING; show(false); },
  };
}

// It changes with the match, not with every picture of it. A step without the moment in the middle of one does not put it out.
function follow(seen, session, isPlaying) {
  const { simulation, selectedId, defending, waiting } = session, { tick } = simulation, { shownTick, ...before } = seen.simulation === simulation ? seen : NOTHING;
  if (before.tick === tick && before.selectedId === selectedId) return seen;
  const toldTick = showsOpening(simulation, selectedId) ? tick : before.selectedId === selectedId ? before.toldTick : -Infinity;
  const isShown = isPlaying && defending && !waiting && tick - toldTick <= STEADY_TICKS;
  return { simulation, selectedId, tick, toldTick, isShown, shownTick: isShown ? tick : shownTick };
}

// As wide on every screen, held upright or sideways; how flat it lies is up to where the camera stands.
function ringOnScreen({ x, z }, camera, halfWidth) {
  const { x: middle, y: height } = point.set(x, 0, z).project(camera), around = Array.from({ length: corners }, (_, index) => {
    const angle = index / corners * 2 * Math.PI, corner = point.set(x + SMALL_METRES * Math.cos(angle), 0, z + SMALL_METRES * Math.sin(angle)).project(camera);
    return { x: corner.x - middle, y: corner.y - height };
  });
  const scale = halfWidth / Math.max(...around.map(corner => Math.abs(corner.x)));
  return around.map(corner => `${(middle + corner.x * scale).toFixed(4)},${(-height - corner.y * scale).toFixed(4)}`).join(' ');
}
