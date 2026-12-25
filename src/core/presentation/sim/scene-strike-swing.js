import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { ACTIONS } from '../match3d/newview/actions.js';

const { smoothstep, clamp, lerp } = THREE.MathUtils;

/* Where the striking leg is at this moment, on the motor's clock: drawn back for as long as the wind-up lasts,
   brought down onto the contact, followed through. Every share below runs on from its last value, whatever the
   button or the motor does in between; that is what keeps the boot from being put somewhere it has not moved to.
   A swing that is broken off, or replaced by one with the other leg, is lowered while the next one begins. */
export function advanceStrikeSwings(swings, strike, moment) {
  const seen = nextPictureOf(swings?.current, moment.time), lowering = nextPictureOf(swings?.lowering, moment.time);
  if (!strike) return { current: null, lowering: loweredSwing(seen ?? lowering, moment.time) };
  const current = swingAt(strike, seen, moment);
  // A new strike begins from the drawn pose, whatever that was: `scene-strike-entry.js` wears the difference off.
  if (!isSameStrike(seen ?? lowering, current)) return { current, lowering: null };
  return { current, lowering: loweredSwing(seen && !isSameLeg(seen, current) ? seen : lowering, moment.time) };
}

function nextPictureOf(swing, time) {
  return swing && time >= swing.time && time - swing.time <= SIM_VIEW_DATA.pose.maximumAnimationGapSeconds ? swing : null;
}

const isSameStrike = (swing, next) => swing?.strike.beganAt === next.strike.beganAt;
const isSameLeg = (swing, next) => isSameStrike(swing, next) && swing.name === next.name && swing.kind === next.kind;

function swingAt(strike, seen, { time, speed, way }) {
  const kind = strikeKind(strike), name = (kind === 'heel' ? 'pass' : kind) + (strike.foot === 'Left' ? 'Left' : '');
  const swing = { strike, kind, name, time, fade: 1 }, last = isSameLeg(seen, swing) ? seen : null;
  // A leg he changes to under the button starts from the ground.
  swing.startedAt = last?.startedAt ?? (isSameStrike(seen, swing) ? time : strike.beganAt);
  swing.descent = descentOf(swing, { last, way });
  swing.landed = strike.contactAt != null && time >= strike.contactAt;
  return Object.assign(swing, swing.landed ? followThrough(swing) : approach(swing, speed));
}

/* Which recorded swing it is: the long one for a ball hit high or hard, the short one for a pass along the ground
   and a chip, and for a back-heel the short one played backwards, from in front of the ball. */
export function strikeKind({ action, style, lofted, technique }) {
  if (technique === 'heel') return 'heel';
  return (action === 'shot' ? !['chip', 'panenka'].includes(style) : lofted) ? 'shot' : 'pass';
}

/* The leg starts down when the time left is what its way to the ball takes: never before the strike is decided on,
   nor before the picture that last showed it still drawn back. It gains speed on the way as far as the way leaves
   room under what a boot can do. When the motor moves the contact, the rest is spread over the time that is left. */
function descentOf({ strike, kind, time }, { last, way }) {
  const { contactAt, committedAt } = strike;
  if (contactAt == null) return null;
  if (last?.down > 0 && last.descent.contactAt === contactAt) return last.descent;
  const speed = STRIKE_VIEW.bootSpeed[kind], decided = committedAt ?? strike.beganAt;
  const seconds = clamp(way * STRIKE_VIEW.acceleration / speed, STRIKE_VIEW.downswingSeconds[kind], STRIKE_VIEW.longestDownswingSeconds[kind]);
  const since = Math.min(Math.max(decided, last?.time ?? decided, contactAt - seconds), contactAt - Number.EPSILON);
  const farthest = (contactAt - since) * speed, gain = clamp(farthest / way, 1, STRIKE_VIEW.acceleration);
  return { contactAt, since, from: last?.travelled ?? 0, gain, begun: time > since, spare: Math.max(0, farthest / gain - way) };
}

function approach(swing, speed) {
  const { kind, name, time, descent } = swing, { contact } = ACTIONS[name], back = STRIKE_VIEW.backswing[kind];
  const down = descent?.begun ? ((time - descent.since) / (descent.contactAt - descent.since)) ** descent.gain : 0;
  const travelled = descent ? lerp(descent.from, 1, down) : 0, drawn = drawnShare(swing, speed);
  return { drawn, down, travelled, clipShare: back + (contact - back) * unease(travelled), weight: lerp(drawn * STRIKE_VIEW.drawnWeight[kind], 1, travelled) };
}

/* How far back the leg is. It is drawn at one pace; under the button it waits part of the way, less far on the run
   because a runner needs that leg, and goes on from there once he lets go. A tap has time for a short swing only. */
function drawnShare({ strike, startedAt, time, descent }, speed) {
  const until = descent ? Math.min(time, descent.since) : time, pace = STRIKE_VIEW.drawSeconds;
  const waiting = lerp(STRIKE_VIEW.heldShare, STRIKE_VIEW.heldRunShare, smoothstep(speed, ...STRIKE_VIEW.heldRunSpeed));
  const allowed = descent ? waiting + Math.max(0, until - (strike.committedAt ?? strike.beganAt)) / pace : waiting;
  return Math.min(smoothstep(until - startedAt, 0, pace), allowed, 1);
}

function followThrough({ strike, kind, name, time }) {
  const { contact } = ACTIONS[name], elapsed = time - strike.contactAt, seconds = STRIKE_VIEW.extensionSeconds[kind];
  const extended = 1 - (1 - clamp(elapsed / seconds, 0, 1)) ** 2;
  return { drawn: 1, down: 1, travelled: 1, clipShare: contact + (STRIKE_VIEW.extension[kind] - contact) * unease(extended),
    weight: 1 - smoothstep(elapsed, seconds, STRIKE_VIEW.followSeconds) };
}

function loweredSwing(swing, time) {
  if (!swing) return null;
  const loweringSince = swing.loweringSince ?? swing.time, elapsed = time - loweringSince, fade = 1 - smoothstep(elapsed, 0, STRIKE_VIEW.loweringSeconds);
  // The boot is on the grass before it is back under him: nobody stands about with a leg up once the ball is gone.
  const grounded = smoothstep(elapsed, 0, STRIKE_VIEW.groundingSeconds);
  return fade > 0 && swing.weight > 0 ? { ...swing, time, loweringSince, fade, grounded } : null;
}

// The clip eases between its keys; this is the key position at which that easing has reached the given share.
function unease(share) { return 0.5 - Math.sin(Math.asin(1 - 2 * clamp(share, 0, 1)) / 3); }
