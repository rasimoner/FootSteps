import SANTRA_DATA from '../../../data/santra.json';
import { bindStick } from './controls.js';

const settings = SANTRA_DATA.derby;
const el = id => document.getElementById(id);
const kinds = {
  shoot: ['chip','hard','placed','fake'],
  pass: ['loft','through','inside','oneTwo'],
  run: ['sombrero','dash','stepover','roulette'],
};
const labels = {
  chip:'Aşırtma', hard:'Sert şut', placed:'Plase', fake:'Şut çalımı',
  loft:'Havadan pas', through:'Ara pası', inside:'Ayak içi', oneTwo:'Verkaç',
  sombrero:'Sombrero', dash:'Depar', stepover:'Makas', roulette:'Dönüş',
};
function gesture(id, event, start) {
  const dx = event.clientX - start.x, dy = event.clientY - start.y;
  if (Math.max(Math.abs(dx),Math.abs(dy)) < settings.swipe) return;
  const direction = Math.abs(dx)>Math.abs(dy) ? (dx>0 ? 1 : 3) : (dy>0 ? 2 : 0);
  return kinds[id][direction];
}
function power(start) {
  return Math.min(1,settings.minimumCharge + (performance.now() - start)/settings.chargeMs);
}
function actionFor(id, state, kind) {
  if (id === 'run') return kind && kind !== 'dash' ? 'skill' : null;
  if (state.defending) return id === 'pass' ? 'switch' : 'tackle';
  if (state.waiting) return id === 'shoot' ? 'shot' : 'pass';
  if (id === 'pass') return 'pass';
  if (kind === 'fake') return 'skill';
  return 'shot';
}

function press(context, id, event) {
  const { active, pad, actions } = context;
  if (!actions.enabled() || active.has(id) || el(id).hidden) return;
  const button = el(id);
  const pointer = event?.pointerId;
  if (pointer != null) button.setPointerCapture(pointer);
  active.set(id, { pointer, start:performance.now(), x:event?.clientX, y:event?.clientY });
  button.classList.add('down');
  if (id === 'run') pad.run = true;
}

function move(context, id, event) {
  const rec = context.active.get(id);
  if (!rec || rec.pointer !== event.pointerId || rec.kind) return;
  rec.kind = gesture(id,event,rec);
  if (rec.kind) context.actions.signal(labels[rec.kind]);
}

function release(context, id, event) {
  const rec = context.active.get(id);
  if (!rec || rec.pointer !== event?.pointerId) return;
  if (event) move(context,id,event);
  const { pad } = context;
  context.active.delete(id);
  el(id).classList.remove('down');
  if (id === 'run') pad.run = false;
  if (event && event.type !== 'pointerup') return;
  submit(context,id,rec);
}

function submit({ pad, actions }, id, rec) {
  if (rec.kind === 'dash') pad.burst = performance.now() + settings.chargeMs;
  const action = actionFor(id, actions.state(), rec.kind);
  if (!action || !actions.enabled()) return;
  const kind = rec.kind === 'fake' ? 'cruyff' : rec.kind;
  pad.request = { action, kind, power:power(rec.start), x:pad.x, y:pad.y };
}

function bindButton(context, id) {
  const button = el(id);
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    press(context,id,event);
  });
  button.addEventListener('pointermove', event => move(context,id,event));
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(type,event=>release(context,id,event));
  }
}

const keys = { Space:'pass', KeyZ:'pass', KeyX:'shoot', ShiftLeft:'run', ShiftRight:'run' };
function bindKeyboard(context, held) {
  const { actions, pad } = context;
  const axis = (a,b) => Number(held.has(a) || held.has(b));
  function key(event) {
    if (event.repeat) return;
    const down = event.type === 'keydown', code = event.code;
    if (code === 'Escape' && down) return actions.pause();
    if (code === 'KeyM' && down) return actions.mode();
    if (!actions.enabled()) return;
    if (keys[code]) {
      event.preventDefault();
      return down ? press(context,keys[code]) : release(context,keys[code]);
    }
    if (down) held.add(code); else held.delete(code);
    pad.x = axis('ArrowRight','KeyD') - axis('ArrowLeft','KeyA');
    pad.y = axis('ArrowDown','KeyS') - axis('ArrowUp','KeyW');
  }
  addEventListener('keydown',key); addEventListener('keyup',key);
}

function meter(active) {
  const rec = active.get('shoot') ?? active.get('pass');
  el('meter').hidden = !rec;
  if (rec) el('meter').firstChild.style.transform = 'scaleX(' + power(rec.start) + ')';
}

export function bindDerbyControls(actions) {
  const held = new Set(), active = new Map(), pad = {};
  const context = { pad, active, actions };
  const reset = bindStick(pad, () => {});
  for (const id of Object.keys(kinds)) bindButton(context,id);
  bindKeyboard(context,held);
  function clear() {
    reset(); held.clear();
    for (const id of active.keys()) el(id).classList.remove('down');
    active.clear();
    Object.assign(pad,{ request:null, run:false, burst:0 });
    meter(active);
  }
  function read() {
    const input = { x:pad.x, y:pad.y, run:pad.run || performance.now() < pad.burst, ...pad.request };
    pad.request = null;
    return input;
  }
  addEventListener('blur',clear);
  addEventListener('orientationchange',clear);
  el('game').addEventListener('contextmenu',event=>event.preventDefault());
  clear();
  return { clear, read, pad, draw: () => meter(active) };
}
