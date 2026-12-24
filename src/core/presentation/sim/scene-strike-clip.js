import * as THREE from 'three';
import { ACTIONS } from '../match3d/newview/actions.js';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';

const { smoothstep, clamp, lerp } = THREE.MathUtils;

/* The recorded swing played on the motor's clock: drawn back as long as the wind-up lasts, fastest at the ball,
   then followed through. A swing that ends without a contact lowers the leg again. */
export function strikeAnimation(actor, strike, { time, speed }) {
  const swing = strike ? swingAt(strike, { time, speed }) : loweredSwing(actor.sceneSwing, time);
  actor.sceneSwing = swing;
  return swing && { name: swing.name, t0: time - swing.clipSeconds, ...(swing.blend == null ? {} : { blend: swing.blend }) };
}

// A ball hit high or hard takes the long swing of a shot; a pass along the ground and a chip take the short one.
export function strikeClipName({ action, style, lofted, foot }) {
  const driven = action === 'shot' ? !['chip', 'panenka'].includes(style) : lofted;
  return (driven ? 'shot' : 'pass') + (foot === 'Left' ? 'Left' : '');
}

function swingAt(strike, { time, speed }) {
  const name = strikeClipName(strike), kind = name.replace('Left', ''), clip = ACTIONS[name];
  const drawn = strikeDrawnAt(strike, kind);
  if (time >= (strike.contactAt ?? Infinity)) return followThrough(strike, { name, kind, time });
  const drawing = smoothstep(time, strike.beganAt, Math.min(drawn, strike.beganAt + STRIKE_VIEW.drawSeconds));
  const back = STRIKE_VIEW.backswing[kind], swung = time <= drawn ? 0 : ((time - drawn) / (strike.contactAt - drawn)) ** STRIKE_VIEW.acceleration;
  const position = swung ? back + (clip.contact - back) * unease(swung) : back * drawing;
  return { name, clipSeconds: position * clip.dur, blend: drawing * swingWeight(strike, { time, drawn, speed }) };
}

export function strikeDrawnAt(strike, kind = strikeClipName(strike).replace('Left', '')) {
  if (strike.contactAt == null) return Infinity;
  return Math.max(strike.contactAt - STRIKE_VIEW.downswingSeconds[kind], (strike.beganAt + strike.contactAt) / 2);
}

function followThrough(strike, { name, kind, time }) {
  const clip = ACTIONS[name], elapsed = time - strike.contactAt, seconds = STRIKE_VIEW.extensionSeconds[kind], extension = STRIKE_VIEW.extension[kind];
  if (elapsed >= seconds) return finishedClip(name, extension * clip.dur + elapsed - seconds);
  return { name, clipSeconds: (clip.contact + (extension - clip.contact) * unease(1 - (1 - elapsed / seconds) ** 2)) * clip.dur, struck: true };
}

function finishedClip(name, clipSeconds) {
  return clipSeconds < ACTIONS[name].dur ? { name, clipSeconds, struck: true } : null;
}

// While the button is held the leg waits half drawn, less so on the run; it goes all the way back once he lets go,
// as far as the time to the contact allows: a tap is a short swing.
function swingWeight(strike, { time, drawn, speed }) {
  const held = lerp(STRIKE_VIEW.heldWeight, STRIKE_VIEW.heldRunWeight, smoothstep(speed, ...STRIKE_VIEW.heldRunSpeed));
  if (strike.contactAt == null) return held;
  const reached = lerp(STRIKE_VIEW.tapWeight, 1, smoothstep(drawn - strike.beganAt, 0, STRIKE_VIEW.drawSeconds));
  if (time > drawn) return lerp(reached, 1, (time - drawn) / (strike.contactAt - drawn));
  return lerp(Math.min(held, reached), reached, smoothstep(time, Math.max(strike.beganAt, drawn - STRIKE_VIEW.drawSeconds), drawn));
}

function loweredSwing(swing, time) {
  if (!swing || swing.struck) return null;
  const loweringSince = swing.loweringSince ?? time, from = swing.from ?? swing.blend;
  const blend = from * (1 - smoothstep(time - loweringSince, 0, STRIKE_VIEW.loweringSeconds));
  return blend > 0 ? { ...swing, loweringSince, from, blend } : null;
}

// The clip eases between its keys; this is the key position at which that easing has reached the given share.
function unease(share) { return 0.5 - Math.sin(Math.asin(1 - 2 * clamp(share, 0, 1)) / 3); }
