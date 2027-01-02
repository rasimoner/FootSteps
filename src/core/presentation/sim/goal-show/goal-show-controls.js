import { ACTION_KEYS, SWIPE_KEYS } from '../../santra/match-keyboard.js';
import { gestureDirection } from '../../santra/swipe-direction.js';
import { swipedCelebration } from './celebration-choice.js';

const SWIPED = ['shoot', 'run', 'through'], SKIPS = 'pass';

/* The player's own buttons after his goal: a swipe on one of the three says how his scorer celebrates, and a press on the fourth passes
   what is on. Only what is pressed from now on counts: a thumb or a key that has been down since before the goal has meant something else. */
export function createGoalShowControls(surface, { choose, skip }) {
  let stop = null;
  return {
    open() { stop ??= listen(surface, { pressed: new Map(), choose, skip }); },
    close() { stop?.(); stop = null; },
  };
}

function listen(surface, context) {
  const listeners = new AbortController(), { signal } = listeners;
  for (const button of [...SWIPED, SKIPS]) {
    const element = surface.querySelector(`[data-pad=${button}]`);
    element.addEventListener('pointerdown', event => press(context, button, event), { signal });
    element.addEventListener('pointermove', event => moveThumb(context, button, event), { signal });
    for (const type of ['pointerup', 'pointercancel']) element.addEventListener(type, () => context.pressed.delete(button), { signal });
  }
  addEventListener('keydown', event => pressKey(context, event), { signal });
  addEventListener('keyup', ({ code }) => context.pressed.delete(ACTION_KEYS[code]), { signal });
  return () => listeners.abort();
}

function press(context, button, { clientX, clientY }) {
  if (button === SKIPS) context.skip();
  else context.pressed.set(button, { x: clientX, y: clientY });
}

function moveThumb(context, button, { clientX, clientY }) {
  const start = context.pressed.get(button);
  if (start) swipe(context, button, gestureDirection({ x: clientX - start.x, y: clientY - start.y }));
}

function pressKey(context, { code, repeat }) {
  if (repeat) return;
  const button = ACTION_KEYS[code], latest = [...context.pressed.keys()].at(-1);
  if (button === SKIPS) context.skip();
  else if (SWIPED.includes(button)) context.pressed.set(button, null);
  else if (latest && SWIPE_KEYS.includes(code)) swipe(context, latest, SWIPE_KEYS.indexOf(code));
}

// One press is good for one choice.
function swipe(context, button, direction) {
  const kind = swipedCelebration(button, direction);
  if (!kind) return;
  context.pressed.delete(button);
  context.choose(kind);
}
