import SANTRA_DATA from '../../../data/santra.json';

export function steer(pad, x, y) {
  const scale = Math.max(1, Math.hypot(x, y));
  pad.x = x / scale; pad.y = y / scale;
  pad.knob.style.transform = 'translate(' + pad.x * 71 + '%,' + pad.y * 71 + '%)';
}

/* The stick and the finger on it. The match may `rest` while the finger stays where it is: from then on `goOn` steers again by where it has got to in
   the meantime. `forget` is for when nobody can tell any more whether it is still there; it is taken up again as soon as it moves. */
export function bindStick(pad, start, element = id => document.getElementById(id)) {
  const stick = element('stick');
  pad.knob = element('knob');
  let finger = null;
  function steerByFinger() {
    const box = stick.getBoundingClientRect(), gain = SANTRA_DATA.stick.gain;
    pad.touchSteering = true;
    steer(pad, gain * ((finger.x - box.left) / box.width - .5), gain * ((finger.y - box.top) / box.height - .5));
    if (Math.hypot(pad.x, pad.y) > SANTRA_DATA.stick.deadZone) start();
  }
  function follow(event) {
    finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
    steerByFinger();
  }
  function centre() { pad.touchSteering = false; steer(pad, 0, 0); }
  function rest() { centre(); pad.lifted = null; }
  stick.addEventListener('pointerdown', event => {
    event.preventDefault();
    pad.lifted = null;
    stick.setPointerCapture(event.pointerId);
    follow(event);
  });
  followPastTheStick({
    moved(event) { if (finger ? finger.id === event.pointerId : startedOn(stick, event)) follow(event); },
    gone(event) {
      if (event.pointerId !== finger?.id) return;
      if (event.type === 'pointerup') pad.lifted = { x: pad.x, y: pad.y, at: performance.now() };
      finger = null;
      centre();
    },
  });
  return { rest, forget() { finger = null; rest(); }, goOn() { if (finger && !pad.touchSteering) steerByFinger(); } };
}

/* The stick loses hold of a finger when it is hidden or moved to another place on the page, while the finger has not gone anywhere. So it is the page
   that listens, and before anybody on it. */
function followPastTheStick({ moved, gone }) {
  addEventListener('pointermove', moved, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, gone, true);
}

// A touch belongs to what it has started on, so one that is felt here has; a mouse is only passing by unless it was pressed here.
const startedOn = (stick, { target, pointerId, pointerType }) => stick.contains(target) && (pointerType === 'touch' || stick.hasPointerCapture(pointerId));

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

// Whatever happens to a finger while the page is away, or turns round, nobody tells.
export function onLostFinger(forget) {
  addEventListener('blur', forget);
  addEventListener('orientationchange', forget);
  document.addEventListener('visibilitychange', () => { if (document.hidden) forget(); });
}

export function attachControls(pad, actions) {
  const stick = bindStick(pad, actions.start);
  const resetKeys = bindKeys(pad, actions);
  const pass = document.getElementById('pass');
  pass.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (event.isPrimary || event.pointerType === 'touch') actions.pass();
  });
  pass.addEventListener('click', event => { if (event.detail === 0) actions.pass(); });
  for (const id of ['again', 'retry']) document.getElementById(id).addEventListener('click', actions.restart);
  const clear = () => { stick.rest(); resetKeys(); pad.tap = null; };
  onLostFinger(() => { stick.forget(); clear(); });
  return clear;
}
