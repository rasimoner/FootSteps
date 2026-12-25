import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { strideTiming: settings, maximumAnimationGapSeconds } = SIM_VIEW_DATA.pose;
const HALF_STRIDE = 0.5;

/* The run goes round and round by itself; what happens at the ball has its own moment. The legs are run a little
   faster or slower so that the boot he plays the ball with is in front of him, about to come down, as he touches it, and
   the boot he stands on is under him when he strikes it. Call this before the run is drawn: it moves only
   `actor.phase`, in which 0 has the left boot under him and half a stride later the right one. */
export function timeStride(actor, { sample, frame, seconds }) {
  const natural = naturalPace(actor), meeting = natural > 0 && seconds > 0 ? nextMeeting(sample, frame.ball) : null;
  if (meeting) actor.phase = turned(actor.phase + correction(actor, { ...meeting, natural, left: meeting.time - (frame.physicsTime - seconds), seconds }));
  actor.sceneStride = { phase: actor.phase, seconds };
}

// What the legs have to be in time for, and where in the stride they are then.
function nextMeeting({ id, strike }, { boot }) {
  const { strikePhase, touchPhase, paceShare, quickerShare } = settings;
  if (strike) return strike.dueAt < Infinity ? { time: strike.dueAt, phase: strikePhase + (strike.foot === 'Left' ? HALF_STRIDE : 0), period: 1, share: Infinity, quicker: quickerShare } : null;
  return boot?.time && boot.playerId === id ? { time: boot.time, phase: touchPhase + (boot.side === 'Left' ? HALF_STRIDE : 0), period: 1, share: paceShare, quicker: 0 } : null;
}

// Strides a second, as the last picture ran them; none when his legs settle back into a stand.
export function naturalPace({ phase, sceneStride: last }) {
  return last?.seconds > 0 && last.seconds <= maximumAnimationGapSeconds ? Math.max(0, nearest(phase - last.phase, 1)) / last.seconds : 0;
}

/* Whichever way is shorter; but he rather gets a quick step in before a strike than hold his legs back, by `quicker`. */
function correction(actor, { phase, period, share, quicker, natural, left, seconds }) {
  if (left <= 0) return 0;
  const missing = nearest(phase - actor.phase - natural * left - quicker, period) + quicker, most = natural * share;
  return Math.max(-most, Math.min(most, missing / left)) * Math.min(seconds, left);
}

const turned = phase => (phase % 1 + 1) % 1;
const nearest = (gap, period) => gap - Math.round(gap / period) * period;
