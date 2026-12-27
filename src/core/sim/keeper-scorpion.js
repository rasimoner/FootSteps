import SCORPION from '../../data/match-sim-scorpion.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { drawSimulationRandom } from './simulation-runtime.js';
import { predictSimulationBall, simulationBallSecondsToLine } from './ball-physics.js';
import { simulationShotProjectsInsideGoal } from './shot-trajectory.js';
import { pointDistance } from './geometry.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { knocked } from './ball-impact.js';

const { eligibility, timing } = SCORPION;
const recoverySeconds = timing.land + timing.settle + timing.kneel + timing.stand + timing.release;

function keeperEligible(simulation, keeper, team) {
  if (!usesCareerGameplayRules(simulation) || !keeperReady(keeper, team) || !simulationPenaltyAreaContains(team, keeper.position)) return false;
  const rivals = simulation.teams.find(candidate => candidate.id !== team.id);
  if (simulation.match.score[team.id] < simulation.match.score[rivals.id]) return false;
  if (rivals.players.some(player => !player.sentOff && pointDistance(player.position, keeper.position) < eligibility.clearanceMetres)) return false;
  return !simulation.events.some(event => event.keeper?.scorpion?.keeperId === keeper.id && event.keeper.scorpion.committed);
}

function keeperReady(keeper, team) {
  if (keeper.duel.state === 'grounded') return false;
  const { reflexes, handling } = keeper.attributes.gk;
  if (reflexes < eligibility.minimumReflexes || handling < eligibility.minimumHandling || keeper.keeper.launchMode !== 'set') return false;
  if (keeper.keeper.setSeconds < MATCH_SIM_DATA.goalkeeper.setSeconds || Math.hypot(keeper.velocity.x, keeper.velocity.y) > eligibility.maximumKeeperSpeed) return false;
  return Math.cos(keeper.heading) * team.direction >= Math.cos(eligibility.maximumHeadingError);
}

function properScorpionContact(touching, position) {
  return touching.verticalVelocity < -eligibility.minimumDescentSpeed
    && Math.abs(touching.position.y - position.y) <= eligibility.maximumLateralMetres
    && Math.abs(touching.height + MATCH_SIM_DATA.ball.radius - eligibility.centerHeightMetres) <= eligibility.maximumVerticalMetres;
}

function scorpionArrival(simulation, keeper) {
  const ball = simulation.ball;
  if (Math.hypot(ball.velocity.x, ball.velocity.y) > eligibility.maximumBallSpeed || pointDistance(ball.position, keeper.position) < eligibility.minimumDistance) return null;
  const seconds = simulationBallSecondsToLine(ball, keeper.position.x);
  if (!Number.isFinite(seconds) || seconds < keeper.keeper.reactionAt - simulation.time + timing.lead || seconds > eligibility.maximumFlightSeconds) return null;
  const touching = predictSimulationBall(ball, seconds);
  return properScorpionContact(touching, keeper.position) ? { contactTime: simulation.time + seconds, keeperId: keeper.id, committed: false } : null;
}

// A rare planned strike against the real flight, not a replacement for an already awarded save.
export function planSimulationScorpion(simulation, keeper, shotEvent) {
  if (shotEvent.style !== 'chip' || !keeperEligible(simulation, keeper, simulation.teams.find(team => team.id === keeper.teamId))) return null;
  if (!simulationShotProjectsInsideGoal(simulation, simulation.ball)) return null;
  const plan = scorpionArrival(simulation, keeper);
  return plan && drawSimulationRandom(simulation) < eligibility.selectionChance ? plan : null;
}

export function activeScorpionPlan(simulation, keeper) {
  const shot = simulation.ball.shot;
  const cue = shot && !shot.rebound && !shot.saved ? simulation.events[shot.eventIndex]?.keeper?.scorpion : null;
  return cue?.keeperId === keeper.id ? cue : null;
}

export function prepareScorpionKeeper(simulation, keeper) {
  const cue = activeScorpionPlan(simulation, keeper);
  if (!cue) return false;
  keeper.target = { ...keeper.position };
  keeper.gait = 'walk';
  if (simulation.time >= cue.contactTime - timing.lead) {
    cue.committed = true;
    keeper.keeper.mode = 'scorpion';
    // Honor recovery in the physical model: no phantom glove contact or running through the dive.
    keeper.duel.state = 'grounded';
    keeper.duel.untilTick = Math.ceil((cue.contactTime + recoverySeconds) / MATCH_SIM_DATA.clock.stepSeconds);
  }
  return true;
}

export function evaluateScorpionContact(cue, keeper, geometry) {
  const { touching, time, position, fraction } = geometry;
  if (!cue.committed || Math.abs(time - cue.contactTime) > eligibility.contactToleranceSeconds || !properScorpionContact(touching, position)) return null;
  return { kind: 'keeper', scorpion: true, player: keeper, fraction, touching, time, difficulty: 0, keeperPosition: position };
}

export function simulationScorpionDeflection(touching, direction) {
  const { kick } = SCORPION;
  const speed = Math.hypot(touching.velocity.x, touching.velocity.y);
  return knocked(touching, { velocity: { x: direction * speed * kick.horizontalFactor, y: touching.velocity.y * kick.lateralFactor }, verticalVelocity: kick.liftSpeed });
}
