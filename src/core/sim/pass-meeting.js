import MATCH_SIM_DATA from '../../data/match-sim.json';
import PASS_DATA from '../../data/player-passes.json';
import { predictSimulationBall } from './ball-physics.js';
import { pointDistance } from './geometry.js';
import { predictSimulationPlayerPosition } from './player-arrival.js';

const { stepSeconds } = MATCH_SIM_DATA.clock, { reachableHeight } = MATCH_SIM_DATA.ball, { chaseHorizonSeconds } = MATCH_SIM_DATA.passing, { atHisFeetMetres } = PASS_DATA.meeting;

// How far from a place he still is when he has sprinted there for so long.
function metresShort(player, place, seconds) {
  return pointDistance(predictSimulationPlayerPosition({ ...player, target: place, gait: 'sprint' }, seconds).position, place);
}

export const isThereAfter = (player, place, seconds) => metresShort(player, place, seconds) <= atHisFeetMetres;

/* Where a man meets a ball that comes to him: the first place on its way at which he is as soon as it is there, with the run he already has,
   or else the one he misses by least. One who starts from a sprint the other way needs longer than from a stand. For a ball into his run he
   runs on to the place it was played to, unless one of the others would be there as well: then he comes for it. */
export function whereHeMeetsBall(player, ball, others) {
  const onTheRun = ball.flight?.called === 'run' ? firstMeeting(player, ball, isAtItsPlace(ball.flight)) : null;
  const isHis = onTheRun?.off <= atHisFeetMetres && !others.some(other => isThereAfter(other, onTheRun.position, onTheRun.seconds));
  return (isHis ? onTheRun : firstMeeting(player, ball, () => true))?.position ?? ball.position;
}

function firstMeeting(player, ball, isMeant) {
  let best = null;
  for (let seconds = stepSeconds; seconds <= chaseHorizonSeconds && !(best?.off <= atHisFeetMetres); seconds += stepSeconds) {
    const { position, height } = predictSimulationBall(ball, seconds);
    if (height > reachableHeight || !isMeant(position)) continue;
    const off = metresShort(player, position, seconds);
    if (!best || off < best.off) best = { off, position, seconds };
  }
  return best;
}

const isAtItsPlace = ({ fromPos, target }) => position => pointDistance(fromPos, position) >= pointDistance(fromPos, target) - atHisFeetMetres;
