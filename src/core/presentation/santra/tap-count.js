import SANTRA_DATA from '../../../data/santra.json';

const { doubleTapMs } = SANTRA_DATA.derby;
const ACTIONS = { shoot: 'shot', pass: 'pass', through: 'through' };

/* Every press is told at once, with how many of the same button have come one soon after another: nothing waits for a second one. The match says what that
   means for a ball in the air. */
export function countTap(pad, id, at) {
  const action = ACTIONS[id], { strikeTap: last } = pad;
  if (!action) return;
  pad.strikeTap = { action, at, count: last?.action === action && at - last.at <= doubleTapMs ? last.count + 1 : 1, isTold: false };
}

// The last press, as long as the match has not been told about it.
export function takeTap({ strikeTap: tap }, now) {
  if (!tap || tap.isTold) return null;
  tap.isTold = true;
  return { action: tap.action, count: tap.count, secondsAgo: (now - tap.at) / 1000 };
}
