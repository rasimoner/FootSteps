import SANTRA_DATA from '../../../data/santra.json';
import { derbyInputPhase, derbyCanSlide } from '../../match/team-control.js';
import { bindStick } from './controls.js';

const settings = SANTRA_DATA.derby;
const byId = id => document.getElementById(id);
const kinds = {
  through: [],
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
  if (state.defending) return { pass:'switch' }[id];
  if (state.waiting) return id === 'shoot' ? 'shot' : 'pass';
  if (id === 'pass' || id === 'through') return 'pass';
  if (kind === 'fake') return 'skill';
  return 'shot';
}

function layout(actions) {
  const game = actions.state();
  return derbyInputPhase(game) ?? (game.defending ? 'defense' : 'attack');
}

// A held button belongs to the layout where the finger landed, even if possession changes twice.
function syncPanel(context) {
  const next = layout(context.actions);
  if (context.layout === next) return;
  context.layout = next;
  context.pad.request = null;
  for (const id of context.active.keys()) {
    if (id === 'run' && !derbyInputPhase(context.actions.state())) {
      context.active.get(id).cancelSwipe = true;
      continue;
    }
    context.active.delete(id);
    context.el(id).classList.remove('down');
    if (id === 'run') context.pad.run = false;
  }
}

function capturePress(button, event) {
  const pointer = event?.pointerId;
  if (pointer != null) button.setPointerCapture(pointer);
  button.classList.add('down');
  return { pointer, start:performance.now(), x:event?.clientX, y:event?.clientY };
}

function press(context, id, event) {
  syncPanel(context);
  const { active, pad, actions } = context;
  if (!actions.enabled() || active.has(id) || context.el(id).hidden) return;
  active.set(id,capturePress(context.el(id),event));
  if (id === 'run') pad.run = true;
  if (actions.state().defending) {
    if (id === 'through') pad.request = { action:'press' };
    if (id === 'shoot' && derbyCanSlide(actions.state())) pad.request = { action:'slide' };
  }
}

function move(context, id, event) {
  const rec = context.active.get(id);
  if (!rec || rec.pointer !== event.pointerId || rec.kind || rec.cancelSwipe) return;
  if (context.layout === 'defense' && id !== 'run') return;
  rec.kind = gesture(id,event,rec);
  if (rec.kind) context.actions.signal(labels[rec.kind]);
}

function release(context, id, event) {
  syncPanel(context);
  const rec = context.active.get(id);
  if (!rec || rec.pointer !== event?.pointerId) return;
  if (event) move(context,id,event);
  const { pad } = context;
  context.active.delete(id);
  context.el(id).classList.remove('down');
  if (id === 'run') pad.run = false;
  if (event && event.type !== 'pointerup') return;
  submit(context,id,rec);
}

function submit({ pad, actions }, id, rec) {
  if (rec.cancelSwipe) return;
  if (rec.kind === 'dash') pad.burst = performance.now() + settings.chargeMs;
  const action = actionFor(id, actions.state(), rec.kind);
  if (!action || !actions.enabled()) return;
  const kind = id === 'through' ? 'through' : rec.kind === 'fake' ? 'cruyff' : rec.kind;
  pad.request = { action, kind, power:power(rec.start), x:pad.x, y:pad.y };
}

function bindButton(context, id) {
  const button = context.el(id);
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

function meter(context) {
  syncPanel(context);
  const { active } = context;
  const rec = context.layout !== 'defense' && (active.get('shoot') ?? active.get('pass') ?? active.get('through'));
  context.el('meter').hidden = !rec;
  if (rec) context.el('meter').firstChild.style.transform = 'scaleX(' + power(rec.start) + ')';
}

export function bindDerbyControls(actions) {
  const held = new Set(), active = new Map(), pad = {};
  const el = actions.element ?? byId;
  const context = { pad, active, actions, el };
  const reset = bindStick(pad, () => {}, el);
  for (const id of Object.keys(kinds)) bindButton(context,id);
  if (!actions.element) bindKeyboard(context,held);
  function clear() {
    reset(); held.clear();
    for (const id of active.keys()) context.el(id).classList.remove('down');
    active.clear();
    Object.assign(pad,{ request:null, run:false, burst:0 });
    context.layout = null;
    context.el('meter').hidden = true;
  }
  function read() {
    syncPanel(context);
    const action = context.layout === 'defense' && active.has('through') ? 'press' : null;
    const input = { action, x:pad.x, y:pad.y, run:pad.run || performance.now() < pad.burst, ...pad.request };
    pad.request = null;
    return input;
  }
  addEventListener('blur',clear);
  addEventListener('orientationchange',clear);
  el('game').addEventListener('contextmenu',event=>event.preventDefault());
  clear();
  return { clear, read, pad, draw: () => meter(context) };
}
