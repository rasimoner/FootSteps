import * as THREE from 'three';
import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import { chooseSaveTechnique, fallsWith } from '../../sim/keeper-save-technique.js';

const { push, gather, rise } = KEEPER_VIEW, { clamp, lerp } = THREE.MathUtils;

export const eased = value => THREE.MathUtils.smoothstep(value, 0, 1);

/* The attempts of a keeper that the picture shows at `time`, the older first, each with the moment he goes for the ball and the one at
   which he is done with it. A ball he leaves alone asks nothing of his body. */
export function shownAttempts({ keeperPresentation, direction }, time) {
  const attempts = (keeperPresentation?.attempts ?? []).filter(({ technique }) => technique !== 'leave').map(attempt => attempt.gathered ? gathering(attempt, direction) : diving(attempt));
  return attempts.filter(({ begins }) => time > begins).reduce(withNext, []).filter(({ ends }) => time < ends);
}

/* The next ball may come before he has got his feet under him again. He leaves off getting up for it and goes on with that from there;
   after another dive he gets up from that one. */
function withNext(earlier, next) {
  const fall = earlier.findLast(({ technique }) => fallsWith(technique));
  if (!fall || next.begins >= fall.ends || risenBy(fall, next.begins) >= rise.feetFrom) return [...earlier, next];
  const stopped = { risen: risenBy(fall, next.begins), goesOnAt: fallsWith(next.technique) ? Infinity : next.risesAt ?? next.time };
  return [...earlier.map(attempt => attempt === fall ? { ...fall, stopped, ends: Math.max(fall.ends, next.ends) } : attempt), { ...next, fromGround: true }];
}

function risenBy({ time, risesAt, ends, stopped }, now) {
  return stopped ? lerp(stopped.risen, 1, shareOf(stopped.goesOnAt, ends, now)) : shareOf(risesAt ?? time, ends, now);
}

/* Nobody moves before the ball is struck. One that is past him before he can get anywhere he goes for all the same, and is late. */
function diving({ from, struckAt, ...attempt }) {
  const { time, startsAt, upAt, lateral, reached } = attempt, takes = lerp(push.nearSeconds, push.farSeconds, clamp(lateral / push.farMetres, 0, 1));
  const begins = Math.max(struckAt, time - takes, Math.min(startsAt, time - push.shortestSeconds)), meets = reached ? time : Math.max(time, begins + push.shortestSeconds);
  return { ...attempt, stood: from, begins, time: meets, ends: upAt ?? meets + KEEPER_VIEW.recoverSeconds };
}

// A ball he can simply take: he bends or reaches for it as he does for a shot, only nobody has seen it coming. For a cross he jumps, the higher the sooner, and takes as long to come down.
function gathering({ from, foreseen, ...attempt }, direction) {
  const { time, height, point } = attempt, technique = chooseSaveTechnique({ lateral: 0, height, difficulty: 0, seconds: Infinity });
  const jumps = foreseen ? THREE.MathUtils.smoothstep(height, ...gather.jumpHeights) : 0, begins = time - lerp(gather.leadSeconds, gather.jumpSeconds, jumps);
  return { ...attempt, stood: from, technique, lateral: Math.abs(point.y - from.y), side: Math.sign(point.y - from.y) || 1, forward: direction, reached: true,
    begins, ends: time + lerp(KEEPER_VIEW.recoverSeconds, gather.landSeconds, jumps) };
}

/* How far along he is with it: he `goes` from 0 to 1 until he is at the ball, faster and faster at first and then as he flies, `falls`
   until he lies on the grass and `rises` until he stands. */
export function progressOf(attempt, now) {
  const { begins, time, landsAt } = attempt;
  return { goes: launched(shareOf(begins, time, now)), falls: shareOf(time, landsAt ?? time, now), rises: risenBy(attempt, now) };
}

const shareOf = (since, until, now) => until > since ? clamp((now - since) / (until - since), 0, 1) : Number(now >= since);

function launched(along) {
  const { drive } = push;
  return (along < drive ? along * along / drive : 2 * along - drive) / (2 - drive);
}
