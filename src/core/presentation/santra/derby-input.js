import SANTRA_DATA from '../../../data/santra.json';
import { derbyInputPhase, derbyCanChallenge } from '../../match/team-control.js';
import { bindMatchKeyboard } from './match-keyboard.js';
import { bindStick } from './controls.js';

const settings = SANTRA_DATA.derby;
const byId = id => document.getElementById(id);
const kinds = {
  through: [],
  slide: [],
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
  if (id === 'run') return kind ? 'skill' : null;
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
  if (context.career) context.pad.burst = 0;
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
  if (!actions.enabled() || active.has(id) || unavailableButton(context,id)) return;
  active.set(id,capturePress(context.el(id),event));
  if (id === 'run') pad.run = true;
  if (context.layout === 'defense') requestDefense(context,id);
}

function unavailableButton(context, id) {
  return id === 'slide' ? context.layout !== 'defense' : context.el(id).hidden;
}

function requestDefense({ pad, career, actions }, id) {
  if (id === 'through' && !career) pad.request = { action:'press' };
  const action = id === 'slide' ? 'slide' : id === 'shoot' ? (career ? 'tackle' : 'slide') : null;
  if (action && derbyCanChallenge(actions.state())) pad.request = { action };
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

function startBurst(pad,actions) {
  const now = performance.now();
  if (actions.element && now < pad.burst) return;
  pad.burst = now + settings.chargeMs;
  if (actions.element && !actions.state().defending) pad.request = {action:'dash',kind:'dash'};
}

function submit({ pad, actions }, id, rec) {
  if (rec.cancelSwipe) return;
  if (rec.kind === 'dash') return startBurst(pad,actions);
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

function pressKey(context, id, code) {
  syncPanel(context);
  const { active, layout } = context;
  const crossing = code === 'KeyA' && id === 'pass';
  if (active.has(id) || (crossing && layout !== 'attack')) return;
  press(context,id);
  const rec = active.get(id);
  if (!rec) return;
  rec.code = code;
  if (crossing) rec.kind = 'cross';
  if (code === 'KeyE' && layout === 'attack') context.pad.run = false;
}

function swipeKey(context, direction) {
  syncPanel(context);
  if (context.layout === 'defense') return;
  const latest = [...context.active].reverse().find(([,rec])=>rec.code && rec.code !== 'KeyW');
  if (!latest) return;
  const [id,rec] = latest;
  if (rec.kind || rec.cancelSwipe) return;
  rec.kind = kinds[id][direction];
  context.actions.signal(labels[rec.kind]);
  if (id === 'run') release(context,id);
}

function keyboardButtons(context) {
  return {
    defending() {
      syncPanel(context);
      return context.layout === 'defense';
    },
    toggle(id,down,code) {
      if (down) pressKey(context,id,code);
      else if (context.active.get(id)?.code === code) release(context,id);
    },
    swipe: direction => swipeKey(context,direction),
  };
}

function running({pad,active},now) {
  if (pad.run || now < pad.burst) return true;
  const run = active.get('run');
  return run?.code === 'KeyE' && now - run.start >= settings.keyboardRunDelayMs;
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
  const context = { pad, active, actions, el, held, career:!!actions.element };
  const reset = bindStick(pad, () => {}, el);
  for (const id of Object.keys(kinds)) if (el(id)) bindButton(context,id);
  bindMatchKeyboard(context,keyboardButtons(context));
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
    const now = performance.now();
    const input = { action, x:pad.x, y:pad.y, run:running(context,now), ...pad.request };
    if (context.career && now < pad.burst) input.burst = true;
    pad.request = null;
    return input;
  }
  addEventListener('blur',clear);
  addEventListener('orientationchange',clear);
  el('game').addEventListener('contextmenu',event=>event.preventDefault());
  clear();
  return { clear, read, pad, draw: () => meter(context) };
}
