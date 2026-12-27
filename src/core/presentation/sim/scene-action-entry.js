import { MathUtils } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

/* The picture hears of a trick, a header or a tackle up to a step of the match after it has begun. He goes into it from the
   way the last picture had him, not in one picture. */
export function easeIntoAction(actor, { act, motion }, moment) {
  const last = actor.sceneActing;
  actor.sceneActing = { act: noticed(last?.act, act, moment), motion: noticed(last?.motion, motion, moment) };
  const eased = (doing, seen) => doing && { ...doing, weight: (doing.weight ?? 1) * (isShownByClock(actor) ? 1 : shareAt(seen, moment.time)) };
  return { act: eased(act, actor.sceneActing.act), motion: eased(motion, actor.sceneActing.motion) };
}

// Of a laboratory keeper the motor does not say beforehand what he is going to do; his pose depends on the time alone.
export const isShownByClock = ({ keeper, sceneSaves }) => keeper && !sceneSaves;

function noticed(last, doing, { time, firstSample }) {
  if (!doing) return null;
  return last?.name === doing.name && last.t0 === doing.t0 ? last : { name: doing.name, t0: doing.t0, seenAt: firstSample ? -Infinity : time };
}

const shareAt = (seen, time) => seen ? MathUtils.smoothstep(time, seen.seenAt, seen.seenAt + SIM_VIEW_DATA.pose.actionEntrySeconds) : 1;

// How far he is into the trick he does, from 0 as the picture hears of it to 1.
export const entryShare = ({ sceneActing }, time) => shareAt(sceneActing?.act, time);
