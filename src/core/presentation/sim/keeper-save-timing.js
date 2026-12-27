import * as THREE from 'three';
import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import { chooseSaveTechnique } from '../../sim/keeper-save-technique.js';

const { push, gather } = KEEPER_VIEW, { clamp, lerp } = THREE.MathUtils;

export const eased = value => THREE.MathUtils.smoothstep(value, 0, 1);

/* The attempts of a keeper that the picture shows at `time`, the older first, each with the moment he goes for the ball and the one at
   which he is done with it. A ball he leaves alone asks nothing of his body. */
export function shownAttempts({ keeperPresentation, direction }, time) {
  const attempts = (keeperPresentation?.attempts ?? []).filter(({ technique }) => technique !== 'leave');
  return attempts.map(attempt => attempt.gathered ? gathering(attempt, direction) : diving(attempt)).filter(({ begins, ends }) => time > begins && time < ends);
}

function diving({ from, ...attempt }) {
  const { time, startsAt, upAt, lateral } = attempt, takes = lerp(push.nearSeconds, push.farSeconds, clamp(lateral / push.farMetres, 0, 1));
  return { ...attempt, stood: from, begins: Math.max(time - takes, Math.min(startsAt, time - push.shortestSeconds)), ends: upAt ?? time + KEEPER_VIEW.recoverSeconds };
}

// A ball he can simply take: he bends or reaches for it as he does for a shot, only nobody has seen it coming.
function gathering({ from, ...attempt }, direction) {
  const { time, height, point } = attempt, technique = chooseSaveTechnique({ lateral: 0, height, difficulty: 0, seconds: Infinity });
  return { ...attempt, stood: from, technique, lateral: Math.abs(point.y - from.y), side: Math.sign(point.y - from.y) || 1, forward: direction, reached: true, begins: time - gather.leadSeconds, ends: time + KEEPER_VIEW.recoverSeconds };
}

/* How far along he is with it: he `goes` from 0 to 1 until he is at the ball, faster and faster at first and then as he flies, `falls`
   until he lies on the grass and `rises` until he stands. */
export function progressOf({ begins, time, landsAt, risesAt, ends }, now) {
  return { goes: launched(shareOf(begins, time, now)), falls: shareOf(time, landsAt ?? time, now), rises: shareOf(risesAt ?? time, ends, now) };
}

const shareOf = (since, until, now) => until > since ? clamp((now - since) / (until - since), 0, 1) : Number(now >= since);

function launched(along) {
  const { drive } = push;
  return (along < drive ? along * along / drive : 2 * along - drive) / (2 - drive);
}
