import KEEPER_VIEW from '../../../data/match-sim-keeper-view.json';
import { interpolateScenePoint, interpolateSceneValue } from './scene-interpolation.js';

/* What he does for the ball has its own times: the latest that is known of it is the best. A cross he goes up for is known a little better with every
   step, and his body follows that without a jerk. */
export function keeperPresentationAt({ previous, player, observed, alpha }) {
  const latest = player.keeperPresentation?.attempts, before = previous.keeperPresentation?.attempts?.findLast(isForeseen);
  if (!latest) return observed.keeperPresentation;
  return { ...observed.keeperPresentation, attempts: latest.map(attempt => isSameCross(before, attempt) ? betweenGuesses(before, attempt, alpha) : attempt) };
}

const isForeseen = ({ foreseen }) => foreseen;

const isSameCross = (before, attempt) => !!before && isForeseen(attempt) && Math.abs(before.time - attempt.time) < KEEPER_VIEW.gather.sameCrossSeconds;

function betweenGuesses(before, attempt, alpha) {
  return { ...attempt, time: interpolateSceneValue(before.time, attempt.time, alpha), height: interpolateSceneValue(before.height, attempt.height, alpha),
    point: interpolateScenePoint(before.point, attempt.point, alpha), from: interpolateScenePoint(before.from, attempt.from, alpha) };
}
