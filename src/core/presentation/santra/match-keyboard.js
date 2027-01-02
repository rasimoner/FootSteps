import { steer } from './controls.js';

const derbyKeys = { Space:'pass', KeyZ:'pass', KeyX:'shoot', ShiftLeft:'run', ShiftRight:'run' };
export const ACTION_KEYS = { KeyW:'through', KeyA:'pass', KeyS:'pass', KeyD:'shoot', KeyE:'run' };
const defenseKeys = { KeyS:'through', KeyD:'shoot', KeyA:'slide', KeyQ:'pass', KeyW:'helper', KeyE:'run' };
export const SWIPE_KEYS = ['KeyX','Space','KeyC','ShiftLeft'];
const arrows = ['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'];
const scrollKeys = [...arrows,'Space'];
const movement = ['KeyD','KeyA','KeyS','KeyW'];

function steerKeys({pad,career,held}, code, down) {
  if (!arrows.includes(code) && (career || !movement.includes(code))) return;
  if (down) held.add(code); else held.delete(code);
  const axis = i => Number(held.has(arrows[i]) || held.has(movement[i]));
  const x = axis(0)-axis(1), y = axis(2)-axis(3);
  if (career) { pad.touchSteering = false; steer(pad,x,y); }
  else Object.assign(pad,{x,y});
}

function derbyShortcut(actions,event) {
  if (event.type !== 'keydown' || event.repeat) return false;
  if (event.code === 'Escape') actions.pause();
  else if (event.code === 'KeyM') actions.mode();
  else return false;
  return true;
}

function handleKey(context, buttons, event) {
  if (!context.career && derbyShortcut(context.actions,event)) return;
  if (!context.actions.enabled()) return;
  if (event.type === 'keydown' && (event.ctrlKey || event.metaKey || event.altKey)) return;
  dispatchKey(context,buttons,event);
}

function dispatchKey(context, buttons, event) {
  const { career } = context;
  const down = event.type === 'keydown', code = event.code;
  const keys = !career ? derbyKeys : buttons.defending() ? defenseKeys : ACTION_KEYS;
  const id = keys[code];
  if (id || scrollKeys.includes(code)) event.preventDefault();
  if (event.repeat) return;
  if (id) return buttons.toggle(id,down,code);
  if (career && down && SWIPE_KEYS.includes(code)) return buttons.swipe(SWIPE_KEYS.indexOf(code));
  steerKeys(context,code,down);
}

export function bindMatchKeyboard(context, buttons) {
  const key = event => handleKey(context,buttons,event);
  addEventListener('keydown',key);
  addEventListener('keyup',key);
}
