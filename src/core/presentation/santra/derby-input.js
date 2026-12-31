import SANTRA_DATA from '../../../data/santra.json';
import { derbyInputPhase, derbyCanChallenge, derbyCanStrike, derbyRunsAfterTouch } from '../../match/team-control.js';
import { bindMatchKeyboard } from './match-keyboard.js';
import { bindStick, isStrike, onLostFinger, stickForStrike } from './controls.js';
import { countTap, takeTap } from './tap-count.js';
import { combinedDefenseTouch, combinedDefenseHold, quickDefensePoke } from './career-defense-touch.js';

const settings = SANTRA_DATA.derby;
const byId = id => document.getElementById(id);
const kinds = {
  through: [],
  slide: [],
  helper: [],
  shoot: ['chip','hard','placed','fake'],
  pass: ['loft','through','inside','oneTwo'],
  run: ['sombrero','dash','stepover','roulette'],
};
const labels = {
  chip:'Aşırtma', hard:'Sert şut', placed:'Plase', fake:'Şut çalımı',
  loft:'Havadan pas', through:'Ara pası', inside:'Ayak içi', oneTwo:'Verkaç',
  sombrero:'Sombrero', rainbow:'Gökkuşağı', dash:'Depar', stepover:'Makas', roulette:'Dönüş',
};
function gestureKind(context, id, direction) {
  return context.career && id === 'run' && direction === 0 ? 'rainbow' : kinds[id][direction];
}

function gestureDirection({ x, y }) {
  if (Math.max(Math.abs(x), Math.abs(y)) < settings.swipe) return;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
}

function drawGesture(button, displacement) {
  const length = Math.hypot(displacement.x, displacement.y);
  const scale = Math.max(length, settings.swipe);
  for (const axis of ['x', 'y']) button.style.setProperty('--pad-tilt-' + axis, displacement[axis] / scale);
}

function clearGesture(button, press) {
  if (!press?.visualized) return;
  press.visualized = false;
  for (const axis of ['x', 'y']) button.style.removeProperty('--pad-tilt-' + axis);
}

function clearButton(button, press) {
  button.classList.remove('down', 'sim-tilt');
  clearGesture(button, press);
}
function power(start) {
  return Math.min(1,settings.minimumCharge + (performance.now() - start)/settings.chargeMs);
}
function actionFor(id, state, kind) {
  if (id === 'helper') return null;
  if (id === 'run') return kind ? 'skill' : null;
  if (state.defending) return { pass:'switch' }[id];
  if (derbyInputPhase(state)) return id === 'shoot' ? 'shot' : 'pass';
  if (id === 'pass' || id === 'through') return 'pass';
  if (kind === 'fake') return 'skill';
  return 'shot';
}

function layout(actions) {
  const game = actions.state();
  return derbyInputPhase(game) ?? (game.defending ? 'defense' : 'attack');
}

function syncPanel(context) {
  syncLayout(context);
  if (context.career) endFinishedPress(context);
}

/* A held button belongs to the layout where the finger landed, even if possession changes twice. Only what a player presses for the moment he
   has the ball goes on into it. */
function syncLayout(context) {
  const next = layout(context.actions), won = context.career && context.layout === 'defense' && next === 'attack';
  if (context.layout === next) return;
  context.layout = next;
  context.pad.request = null;
  if (context.career) context.pad.burst = 0;
  for (const [id, press] of context.active) {
    if (won && goesOnWithBall(context, id, press)) continue;
    if (retainsRun(context, id, press)) {
      press.cancelSwipe = true;
      const button = context.el(id);
      button.classList.remove('sim-tilt');
      clearGesture(button, press);
      continue;
    }
    context.active.delete(id);
    clearButton(context.el(id), press);
    if (id === 'run') context.pad.run = false;
  }
}

// The thumb on the run button runs on with the ball, and a pass button pressed a moment too early is the pass, from now on.
function goesOnWithBall(context, id, press) {
  if (press.pointer == null) return false;
  if (id === 'run') { Object.assign(press, { defenseCombo: false, cancelSwipe: true }); context.pad.run = true; return true; }
  if (id !== 'pass') return false;
  press.start = performance.now();
  return true;
}

function retainsRun(context, id, press) {
  return id === 'run' && !derbyInputPhase(context.actions.state())
    && (!context.actions.compactDefense || press.pointer == null);
}

function capturePress(button, event) {
  const pointer = event?.pointerId;
  if (pointer != null) button.setPointerCapture(pointer);
  button.classList.add('down');
  return { pointer, start:performance.now(), x:event?.clientX, y:event?.clientY };
}

function usesGestureFeedback(context, id) { return context.career && context.layout !== 'defense' && kinds[id].length; }

function press(context, id, event) {
  syncPanel(context);
  const { active, pad, actions } = context;
  if (!actions.enabled() || active.has(id) || unavailableButton(context,id,event)) return;
  const button = context.el(id);
  const press = capturePress(button,event);
  press.showGesture = usesGestureFeedback(context, id) && event?.pointerId != null;
  if (press.showGesture) button.classList.add('sim-tilt');
  press.defenseCombo = combinedDefenseTouch(context,id,event);
  active.set(id,press);
  if (id === 'run' && !press.defenseCombo) pad.run = true;
  answerAtOnce(context,id,press);
}

// What does not wait for the button to come up again.
function answerAtOnce(context, id, press) {
  if (context.layout === 'defense') requestDefense(context,id);
  if (context.career && context.layout === 'attack') countTap(context.pad,id,press.start);
  if (context.career && context.layout === 'throwIn') throwAtOnce(context,id,press);
}

// How far it goes follows from whom it goes to: there is no force to wait for.
function throwAtOnce(context, id, press) {
  context.active.delete(id);
  submit(context,id,press);
}

function unavailableButton(context, id, event) {
  if (context.actions.compactDefense && !event && context.layout === 'defense' && ['through','shoot'].includes(id)) return false;
  return id === 'slide' ? context.layout !== 'defense' : context.el(id).hidden;
}

function requestDefense({ pad, career, actions }, id) {
  if (id === 'helper') pad.togglesHelp = true;
  if (id === 'through' && !career) pad.request = { action:'press' };
  const action = id === 'slide' ? 'slide' : id === 'shoot' ? (career ? 'tackle' : 'slide') : null;
  if (action && derbyCanChallenge(actions.state())) pad.request = { action };
}

function canMoveButton(press,event) {
  return press && press.pointer === event.pointerId && !press.kind && !press.cancelSwipe && !press.defenseCombo;
}

function move(context, id, event) {
  const rec = context.active.get(id);
  if (!canMoveButton(rec,event)) return;
  if (context.layout === 'defense' && id !== 'run') return;
  const displacement = { x: event.clientX - rec.x, y: event.clientY - rec.y };
  if (rec.showGesture && event.type === 'pointermove') {
    drawGesture(context.el(id), displacement);
    rec.visualized = true;
  }
  rec.kind = gestureKind(context, id, gestureDirection(displacement));
  if (rec.kind) context.actions.signal(labels[rec.kind]);
}

function release(context, id, event) {
  syncPanel(context);
  const rec = context.active.get(id);
  if (!rec || rec.pointer !== event?.pointerId) return;
  if (event) move(context,id,event);
  const { pad } = context;
  context.active.delete(id);
  clearButton(context.el(id), rec);
  if (id === 'run') pad.run = false;
  if (event && event.type !== 'pointerup') return;
  finishButtonRelease(context,id,rec);
}

function finishButtonRelease(context,id,rec) {
  if (rec.defenseCombo) {
    if (context.actions.enabled() && derbyCanChallenge(context.actions.state())) context.pad.request = quickDefensePoke(rec,performance.now());
    return;
  }
  if (!rec.cancelSwipe) submit(context,id,rec);
}

function startBurst(pad,actions) {
  const now = performance.now();
  if (actions.element && now < pad.burst) return;
  pad.burst = now + settings.chargeMs;
  if (actions.element && !actions.state().defending) pad.request = {action:'dash',kind:'dash'};
}

function submit({ pad, actions }, id, rec) {
  if (rec.kind === 'dash') return startBurst(pad,actions);
  const action = actionFor(id, actions.state(), rec.kind);
  if (!action || !actions.enabled()) return;
  const kind = id === 'through' ? 'through' : rec.kind === 'fake' ? 'cruyff' : rec.kind;
  pad.request = { action, kind, power:power(rec.start), ...stickFor(action,pad) };
}

const stickFor = (action,pad) => isStrike(action) ? stickForStrike(pad) : { x:pad.x, y:pad.y };

function heldStrikeButton({ active, layout }) {
  return layout === 'attack' ? ['shoot','pass','through'].find(button => active.has(button) && !active.get(button).cancelSwipe) : null;
}

/* A press is good for one strike. A full bar has nothing left to wait for, so with the ball at his foot the button
   lets go by itself; and once the ball he drew his leg back for is gone, the press is over too. The finger that is
   still down, or comes up later, then asks for nothing more. */
function endFinishedPress(context) {
  const { active, actions } = context, id = heldStrikeButton(context);
  if (!id) return;
  const rec = active.get(id), state = actions.state(), atFoot = derbyCanStrike(state), full = power(rec.start) >= 1;
  const waiting = atFoot ? !full : !rec.hadBall || derbyRunsAfterTouch(state);
  rec.hadBall ||= atFoot;
  if (waiting) return;
  active.delete(id);
  clearButton(context.el(id), rec);
  if (atFoot) submit(context,id,rec);
}

// The leg is drawn back while the button is still down; a feint looks like the shot it pretends to be.
function heldStrike(context) {
  const { pad, active } = context, id = heldStrikeButton(context);
  if (!id) return null;
  const rec = active.get(id), action = id === 'shoot' ? 'shot' : 'pass';
  return { action, kind:id === 'through' ? 'through' : rec.kind, power:power(rec.start), ...stickFor(action,pad) };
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
  rec.kind = gestureKind(context, id, direction);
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
  const bar = context.el('meter');
  bar.hidden = !rec;
  if (!rec) return;
  bar.dataset.almostFull = power(rec.start) >= settings.almostFullCharge;
  bar.firstChild.style.transform = 'scaleX(' + power(rec.start) + ')';
}

export function bindDerbyControls(actions) {
  const held = new Set(), active = new Map(), pad = {};
  const el = actions.element ?? byId;
  const context = { pad, active, actions, el, held, career:!!actions.element };
  const stick = bindStick(pad, () => {}, el);
  for (const id of Object.keys(kinds)) if (el(id)) bindButton(context,id);
  bindMatchKeyboard(context,keyboardButtons(context));
  function clear() {
    stick.rest(); held.clear();
    for (const [id, rec] of active) clearButton(context.el(id), rec);
    active.clear();
    Object.assign(pad,{ request:null, strikeTap:null, togglesHelp:false, run:false, burst:0 });
    context.layout = null;
    context.el('meter').hidden = true;
  }
  function read() {
    stick.goOn();
    syncPanel(context);
    const action = context.layout === 'defense' && active.has('through') ? 'press' : null;
    const now = performance.now();
    const input = { action, x:pad.x, y:pad.y, run:running(context,now), ...combinedDefenseHold(context,now), ...pad.request };
    if (pad.togglesHelp) input.togglesHelp = true;
    if (context.career && now < pad.burst) input.burst = true;
    const tapped = takeTap(pad,now), preparing = context.career ? heldStrike(context) : null;
    if (tapped) input.tapped = tapped;
    if (preparing) input.preparing = preparing;
    Object.assign(pad,{ request:null, togglesHelp:false });
    return input;
  }
  onLostFinger(() => { stick.forget(); clear(); });
  el('game').addEventListener('contextmenu',event=>event.preventDefault());
  clear();
  return { clear, read, pad, draw: () => meter(context), held: () => heldStrike(context) };
}
