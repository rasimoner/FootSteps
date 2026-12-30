import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerKeeperSkill, effectiveCareerSkill } from './career-attributes.js';
import { pointDistance, vectorLength } from './geometry.js';
import { drawSimulationRandom } from './simulation-runtime.js';

const settings = KEEPER_DECISIONS.early, { maximum } = MATCH_SIM_DATA.attributes;

/* A shot from so near leaves him no time to see where it goes, and he may throw himself to a side as it is struck. Who stays calm does it less
   often and knows better which side. When he is right he is there sooner; when he is wrong he lies in the other corner. */
export function divesEarly(simulation, keeper) {
  const { ball } = simulation, secondsToHim = pointDistance(ball.position, keeper.position) / (vectorLength(ball.velocity) || 1);
  if (ball.shot.penalty || secondsToHim > settings.withinSeconds) return null;
  const calm = effectiveCareerSkill(keeper, 'composure') / maximum, skill = effectiveCareerKeeperSkill(keeper, 'oneOnOne') / maximum;
  if (drawSimulationRandom(simulation) >= settings.nervousShare + (settings.calmShare - settings.nervousShare) * calm) return null;
  return drawSimulationRandom(simulation) < settings.rightShare + skill * settings.rightSkillShare ? 'right' : 'wrong';
}

// He lies on the other side, and only his legs are still where he stood: he has gone too early, or somebody has turned the ball away from him.
export function isWrongFooted({ events }, { keeper: { shotIndex } }) {
  const seen = events[shotIndex]?.keeper;
  return seen?.early === 'wrong' || !!seen?.misled;
}

export function wrongSide({ position }, arrival) {
  return { ...arrival, y: position.y - (Math.sign(arrival.y - position.y) || 1) * settings.wrongWayMetres };
}
