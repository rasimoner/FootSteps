import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { strideTiming: settings, maximumAnimationGapSeconds } = SIM_VIEW_DATA.pose, { stepSeconds } = MATCH_SIM_DATA.clock;
const HALF_STRIDE = 0.5;

/* The run goes round and round by itself; what happens at the ball has its own moment. The legs are run a little
   faster or slower so that a boot is in front of him, about to come down, when the ball is there to be touched, and
   the boot he stands on is under him when he strikes it. Call this before the run is drawn: it moves only
   `actor.phase`, in which 0 has the left boot under him and half a stride later the right one. */
export function timeStride(actor, { sample, frame, seconds }) {
  const natural = naturalPace(actor), meeting = natural > 0 && seconds > 0 ? nextMeeting(actor, sample, frame) : null;
  if (meeting) actor.phase = turned(actor.phase + correction(actor, { ...meeting, natural, left: meeting.time - (frame.physicsTime - seconds), seconds }));
  actor.sceneStride = { phase: actor.phase, seconds };
}

// What the legs have to be in time for, and where in the stride they are then.
function nextMeeting(actor, sample, frame) {
  const { strike } = sample, { strikePhase, touchPhase, paceShare, quickerShare } = settings;
  if (strike) return strike.dueAt < Infinity ? { time: strike.dueAt, phase: strikePhase + (strike.foot === 'Left' ? HALF_STRIDE : 0), period: 1, share: Infinity, quicker: quickerShare } : null;
  const touch = nextTouch(actor, sample, frame);
  return touch && { time: touch, phase: touchPhase, period: HALF_STRIDE, share: paceShare, quicker: 0 };
}

// Strides a second, as the last picture ran them.
function naturalPace({ phase, sceneStride: last }) {
  return last?.seconds > 0 && last.seconds <= maximumAnimationGapSeconds ? turned(phase - last.phase) / last.seconds : 0;
}

/* Whichever way is shorter; but he rather gets a quick step in before a strike than hold his legs back, by `quicker`. */
function correction(actor, { phase, period, share, quicker, natural, left, seconds }) {
  if (left <= 0) return 0;
  const missing = nearest(phase - actor.phase - natural * left - quicker, period) + quicker, most = natural * share;
  return Math.max(-most, Math.min(most, missing / left)) * Math.min(seconds, left);
}

/* When the ball is touched next: as soon as the motor has made the touch, exactly; before that after as long as the
   last one took. */
function nextTouch(actor, sample, { ball, physicsTime }) {
  if (ball.touch?.playerId === sample.id) return ball.touch.time;
  actor.sceneRhythm = touchRhythm(actor.sceneRhythm, lastTouch(sample, ball));
  const { made, period } = actor.sceneRhythm ?? {};
  return period && made + period > physicsTime ? made + period : null;
}

function lastTouch({ id }, { carry }) {
  return carry?.playerId === id && carry.touchTick != null && !carry.skill ? carry.touchTick * stepSeconds : null;
}

function touchRhythm(rhythm, made) {
  if (made == null) return null;
  return rhythm?.made === made ? rhythm : { made, period: rhythm ? made - rhythm.made : null };
}

const turned = phase => (phase % 1 + 1) % 1;
const nearest = (gap, period) => gap - Math.round(gap / period) * period;
