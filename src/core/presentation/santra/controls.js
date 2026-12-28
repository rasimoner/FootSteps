import SANTRA_DATA from '../../../data/santra.json';

export function steer(pad, x, y) {
  const scale = Math.max(1, Math.hypot(x, y));
  pad.x = x / scale; pad.y = y / scale;
  pad.knob.style.transform = 'translate(' + pad.x * 71 + '%,' + pad.y * 71 + '%)';
}

export function bindStick(pad, start, element = id => document.getElementById(id)) {
  const stick = element('stick');
  pad.knob = element('knob');
  let pointer = null;
  function move(event) {
    if (pointer !== event.pointerId) return;
    const box = stick.getBoundingClientRect(), gain = SANTRA_DATA.stick.gain;
    pad.touchSteering = true;
    steer(pad, gain * ((event.clientX - box.left) / box.width - .5), gain * ((event.clientY - box.top) / box.height - .5));
    if (Math.hypot(pad.x, pad.y) > SANTRA_DATA.stick.deadZone) start();
  }
  function reset() { pointer = null; pad.touchSteering = false; steer(pad, 0, 0); }
  stick.addEventListener('pointerdown', event => {
    if (pointer !== null) return;
    event.preventDefault();
    pointer = event.pointerId;
    pad.lifted = null;
    stick.setPointerCapture(pointer); move(event);
  });
  stick.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(type, event => {
      if (event.pointerId !== pointer) return;
      if (type === 'pointerup') pad.lifted = { x: pad.x, y: pad.y, at: performance.now() };
      reset();
    });
  }
  return () => { reset(); pad.lifted = null; };
}

const justLifted = ({ lifted }) => !!lifted && performance.now() - lifted.at < SANTRA_DATA.derby.liftTogetherMs;

/* Where the thumb shows a team-mate, or a part of the goal. Both thumbs often come up together, and the one on the stick a moment earlier: it
   still means what it has shown so far. */
export const stickForStrike = pad => justLifted(pad) ? { x: pad.lifted.x, y: pad.lifted.y } : { x: pad.x, y: pad.y };

const STRIKES = ['pass', 'shot'];
export const isStrike = action => STRIKES.includes(action);

// Whether what is asked for is shown by a thumb on the screen: that of a pass or a shot may have come up just now.
export const isShownByThumb = (pad, { action, preparing }) => pad.touchSteering || isStrike(action ?? preparing?.action) && justLifted(pad);

function bindKeys(pad, actions) {
  const held = new Set();
  const axis = (a, b) => Number(held.has(a) || held.has(b));
  function key(event) {
    if (!/^(Key[WASDRZ]|Arrow(Left|Right|Up|Down)|Space)$/.test(event.code)) return;
    event.preventDefault();
    if (event.repeat) return;
    const pressed = event.type === 'keydown';
    if (event.code === 'KeyR') { if (pressed) actions.restart(); return; }
    if (['Space','KeyZ'].includes(event.code)) { if (pressed) actions.pass(); return; }
    if (pressed) { held.add(event.code); actions.start(); }
    else held.delete(event.code);
    steer(pad, axis('KeyD','ArrowRight') - axis('KeyA','ArrowLeft'), axis('KeyS','ArrowDown') - axis('KeyW','ArrowUp'));
  }
  addEventListener('keydown', key); addEventListener('keyup', key);
  return () => held.clear();
}

export function attachControls(pad, actions) {
  const resetStick = bindStick(pad, actions.start);
  const resetKeys = bindKeys(pad, actions);
  const pass = document.getElementById('pass');
  pass.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (event.isPrimary || event.pointerType === 'touch') actions.pass();
  });
  pass.addEventListener('click', event => { if (event.detail === 0) actions.pass(); });
  for (const id of ['again', 'retry']) document.getElementById(id).addEventListener('click', actions.restart);
  const clear = () => { resetStick(); resetKeys(); pad.tap = null; };
  addEventListener('blur', clear);
  addEventListener('orientationchange', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  return clear;
}
