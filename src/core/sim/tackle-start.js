import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerSkill } from './career-attributes.js';
import { fitCarryTarget } from './dribble-evaluation.js';
import { simulationDurationTicks } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { planningDistance } from './geometry.js';
import { predictSimulationBall } from './ball-physics.js';
import { predictSimulationPlayerPosition } from './player-arrival.js';
import { drawSimulationRandom } from './simulation-runtime.js';

/* The step at the end of which that much time has gone by. The one that is under way counts: everybody still moves in it. */
export const tickAfter = ({ tick }, seconds) => tick + Math.round(seconds / MATCH_SIM_DATA.clock.stepSeconds) - 1;

export function beginSimulationTackle(simulation, defender, { victim, kind, manual = false }) {
  const settings = MATCH_SIM_DATA.duels;
  const error = 1 - effectiveCareerSkill(defender, 'tackling') / MATCH_SIM_DATA.attributes.maximum;
  const slide = usesCareerGameplayRules(simulation) || manual ? settings.controlledSlideSeconds : settings.slidingSeconds;
  const duration = (kind === 'sliding' ? slide : settings.standingSeconds)
    + drawSimulationRandom(simulation) * settings.timingErrorSeconds * error;
  const contactTick = simulation.tick + simulationDurationTicks(duration);
  const preparation = (contactTick - simulation.tick) * MATCH_SIM_DATA.clock.stepSeconds;
  const predicted = predictTackleBall(simulation, victim, preparation);
  const aimError = (drawSimulationRandom(simulation) * 2 - 1) * settings.directionError * error;
  const direction = Math.atan2(predicted.y - defender.position.y, predicted.x - defender.position.x) + aimError;
  const reach = kind === 'sliding' ? settings.slidingReach : settings.standingReach;
  defender.duel.tackle = { victimId: victim.id, kind, direction, reach, aim: predicted, aimError, startTick: simulation.tick, contactTick,
    distance: planningDistance(defender.position, simulation.ball.position), victimSpeed: Math.hypot(victim.velocity.x, victim.velocity.y) };
  if (manual) defender.duel.tackle.interactive = true;
  defender.duel.state = 'tackling';
  defender.target = fitCarryTarget(predicted);
  defender.motionMode = 'tackling';
}

// A shielded ball is not in front of the man, but wherever he has turned it.
const rollsBallRoundHim = ({ defending, ownerDecision }, { id }) => ownerDecision.selected === 'shield' || defending.standing?.playerId === id;

// Where the ball will be when a foot that sets off for it now gets there.
export const predictTackleBall = (simulation, victim, seconds) => foreseeCarrier(simulation, victim, seconds).ball;

// Where the man with the ball will stand by then, and where he will have the ball.
export function foreseeCarrier(simulation, victim, seconds) {
  const { ball, ownerDecision } = simulation, isFree = ball.ownerId == null;
  const shields = usesCareerGameplayRules(simulation) && rollsBallRoundHim(simulation, victim), motion = { ...victim, motionMode: isFree ? victim.motionMode : ownerDecision.selected };
  if (!isFree && (shields || ['pass', 'shot'].includes(motion.motionMode))) { motion.target = victim.position; motion.gait = 'walk'; }
  const { position: legs, heading } = predictSimulationPlayerPosition(motion, seconds), offset = MATCH_SIM_DATA.ball.footOffset;
  if (isFree) return { legs, heading, ball: predictSimulationBall(ball, seconds).position };
  if (shields) return { legs, heading, ball: { x: ball.position.x + legs.x - victim.position.x, y: ball.position.y + legs.y - victim.position.y } };
  return { legs, heading, ball: { x: legs.x + Math.cos(heading) * offset, y: legs.y + Math.sin(heading) * offset } };
}
