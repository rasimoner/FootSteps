import { usesCareerGameplayRules } from './gameplay-rules.js';
import { keeperCrossContactMotion } from './keeper-cross.js';
import { simulationReceivingTurnMotion } from './receiving-turn.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { isInShoulderRun, simulationPlayerAvailable } from './duel-state.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { predictSimulationBall, simulationBallDescentSeconds } from './ball-physics.js';
import { pointDistance } from './geometry.js';
import { isDribbling } from './player-movement.js';
import { letsItRun } from './open-run.js';
import { bootContactFraction, goForBall, isStruckPastHim, legsContactFraction, lungeReaches, mayGoForBall, takerOf, takesWithBoot } from './ball-taking.js';
import { askedContactFraction, askedStrikerId } from './first-time-strike.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationWallContactFraction, simulationWallJumpActive } from './wall-reaction.js';
import { simulationNutmegContactMotion } from './nutmeg-geometry.js';
import { simulationTrapContactMotion } from './first-touch-technique.js';
import { pendingFreeSkillContact, freeSkillContactFraction, awaitsItsFall, juggleRecoveryMotion } from './multi-air-contact.js';
import { isLeaping, leapContactFraction } from './leap.js';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import AERIAL from '../../data/aerial-play.json';

const { max, min, sqrt } = Math;
const { touchMinimum, touchSpeedDistance, touchSkillDistance } = MATCH_SIM_DATA.dribbling, LONGEST_TOUCH = touchMinimum + touchSpeedDistance + touchSkillDistance;

export function captureSimulationPlayerPositions(simulation) {
  const runtime = simulationRuntime(simulation);
  runtime.players.forEach((player, index) => {
    runtime.previousPositions[index * 2] = player.position.x;
    runtime.previousPositions[index * 2 + 1] = player.position.y;
  });
}

export function earliestSimulationBallContact(simulation, motion) {
  if (takerOf(simulation)) return contactOnTheWay(simulation, motion, takerOf(simulation));
  const carrier = simulationRuntime(simulation).byId.get(simulation.ball.carry?.playerId), waits = player => takesWithBoot(simulation, player) && !mayGoForBall(simulation, player, carrier);
  const first = earliestContactWithin(simulation, motion, player => !waits(player)), atHisFeet = earliestBootContact(simulation, { ...motion, shielded: true }, waits);
  if (atHisFeet && contactPrecedes(simulation, atHisFeet, first)) return atHisFeet;
  if (!first || !takesWithBoot(simulation, first.player)) return first;
  goForBall(simulation, first.player);
  return contactOnTheWay(simulation, motion, first.player);
}

// Whose boot gets to it first while one of them goes for it. In the moment the others would have it again he lunges for it.
function contactOnTheWay(simulation, motion, taker) {
  const first = earliestBootContact(simulation, { ...motion, stretches: true });
  if (!first || first.player.teamId === taker.teamId) return first;
  const runtime = simulationRuntime(simulation), previous = playerSegmentStart(runtime, runtime.players.indexOf(taker), motion);
  return lungeReaches(taker, previous, { ...motion, fraction: first.fraction }) ? { player: taker, fraction: first.fraction, previous } : first;
}

// While somebody goes for the ball, it is not enough for anybody to be near it.
function earliestBootContact(simulation, motion, mayTouch = () => true) {
  const runtime = simulationRuntime(simulation);
  return runtime.players.reduce((earliest, player, index) => {
    if (isLeaping(player) || !canTouchSimulationBall(simulation, player) || !mayTouch(player)) return earliest;
    const previous = playerSegmentStart(runtime, index, motion), fraction = shareToBoot(simulation, { player, previous }, motion);
    return fraction !== null && contactPrecedes(simulation, { player, fraction }, earliest) ? { player, fraction, previous } : earliest;
  }, null);
}

function shareToBoot(simulation, { player, previous }, motion) {
  const { ball } = simulation;
  if (player.id === askedStrikerId(simulation)) return askedContactFraction(simulation, motion);
  if (awaitsItsFall(ball, player)) return simulationContactFraction(player, previous, juggleRecoveryMotion(ball, player, { ...motion, radius: simulationShotContactRadius(simulation) }));
  return isStruckPastHim(simulation, motion) ? legsContactFraction(player, previous, motion) : bootContactFraction(player, previous, motion);
}

function earliestContactWithin(simulation, motion, mayTouch) {
  const runtime = simulationRuntime(simulation), askedId = askedStrikerId(simulation);
  let earliest = null;
  const contactMotion = { startTime: simulation.time - MATCH_SIM_DATA.clock.stepSeconds, ...motion, radius: simulationShotContactRadius(simulation) };
  runtime.players.forEach((player, index) => {
    if (!canTouchSimulationBall(simulation, player) || !mayTouch(player)) return;
    const previous = playerSegmentStart(runtime, index, motion);
    const skill = pendingFreeSkillContact(simulation.ball, player);
    const fraction = isLeaping(player) ? leapContactFraction(player, previous, contactMotion) : player.id === askedId ? askedContactFraction(simulation, contactMotion) : skill ? freeSkillContactFraction(simulation, player, motion)
      : simulationContactFraction(player, previous, reachMotion(simulation, player, contactMotion));
    if (fraction === null) return;
    const candidate = { player, fraction, previous, ...(skill ? { freeSkill: skill } : {}) };
    if (contactPrecedes(simulation, candidate, earliest)) earliest = candidate;
  });
  return earliest;
}

function reachMotion(simulation, player, motion) {
  const reach = juggleRecoveryMotion(simulation.ball, player, yieldingShotContactMotion(player, startingCarryContactMotion(simulation, player, motion)));
  return simulationNutmegContactMotion(simulation, player, simulationAerialContactMotion(simulation, player, reach));
}

// Let a goal-bound shot pass a yielding teammate's reach, not through their body.
function yieldingShotContactMotion(player, motion) {
  const yielding = motion.yielding;
  if (!yielding || player.teamId !== yielding.teamId || player.id === yielding.manualId) return motion;
  return { ...motion, radius: MATCH_SIM_DATA.shooting.yieldingBodyRadius + MATCH_SIM_DATA.ball.radius };
}

function simulationAerialContactMotion(simulation, player, motion) {
  if (simulation.ball.flight?.cross) return player.slot === 'GK' ? keeperCrossContactMotion(simulation, player, motion) : { ...motion, radius: RESTART_DATA.aerial.horizontalReach };
  const taken = simulationTrapContactMotion(simulation, player, simulationReceivingTurnMotion(simulation, player, motion));
  return isOverHisChest(simulation, motion) ? { ...taken, radius: Math.min(taken.radius ?? Infinity, RESTART_DATA.aerial.horizontalReach) } : taken;
}

// What is as high as that he has to stand under: there is no stretching a leg for it.
function isOverHisChest(simulation, { before, after }) {
  return usesCareerGameplayRules(simulation) && Math.min(before.height, after.height) > AERIAL.meeting.lowestMetres;
}

// The dispossessed foot already overlaps the ball. Allow time to react to the deflection.
function recoveringFromContact(simulation, player) {
  const contact = simulation.defending.lastContact;
  return contact?.victimId === player.id && simulation.tick < contact.recoverTick
    && simulation.ball.excludedId === contact.defenderId;
}

// A man needs his balance, and a leg to spare, to play the ball: the one of a tackle is on its way to it already.
const hasNoFootFree = (simulation, player) => isInShoulderRun(simulation, player) || !!player.duel.unsteady || !!player.duel.tackle && usesCareerGameplayRules(simulation);

// Up in the air for it he needs his head alone, whatever a shoulder has done to him.
const cannotPlayYet = (simulation, player) => !isLeaping(player) && hasNoFootFree(simulation, player) || recoveringFromContact(simulation, player);

const leavesBallAlone = (simulation, player) => leavesToCarrier(simulation, player) || letsItRun(simulation, player);

function canTouchSimulationBall(simulation, player) {
  const ball = simulation.ball;
  if (!simulationPlayerAvailable(player) || cannotPlayYet(simulation, player)) return false;
  if (ball.heldBy != null) return false;
  if (keeperAwaitsShotContact(simulation, player) || leavesBallAlone(simulation, player)) return false;
  if (ball.restart && ball.restart.takerId !== player.id) return false;
  return ball.excludedId !== player.id || simulation.tick >= ball.controlAfterTick || canRecoverStartingCarry(simulation, player);
}

// The lock prevents immediate self-contact after a kick; it must not force
// a runner to overrun a slow launch that is already under his stride.
function canRecoverStartingCarry(simulation, player) {
  const ball = simulation.ball, carry = ball.carry, settings = MATCH_SIM_DATA.dribbling;
  if (!usesCareerGameplayRules(simulation) || carry?.playerId !== player.id || carry.skill || ball.height || ball.verticalVelocity) return false;
  if (!isDribbling(player) || simulation.events[carry.eventIndex].distance >= settings.startTouchDistance) return false;
  const seconds = (ball.controlAfterTick - simulation.tick) * MATCH_SIM_DATA.clock.stepSeconds;
  return closingStartingTouch(ball, player, seconds);
}

function startingCarryContactMotion(simulation, player, motion) {
  const ball = simulation.ball;
  if (ball.excludedId !== player.id || simulation.tick >= ball.controlAfterTick) return motion;
  return { ...motion, radius: MATCH_SIM_DATA.ball.footOffset };
}

function closingStartingTouch(ball, player, seconds) {
  const speed = Math.hypot(player.velocity.x, player.velocity.y);
  if (speed <= Math.hypot(ball.velocity.x, ball.velocity.y)) return false;
  const x = ball.position.x - player.position.x, y = ball.position.y - player.position.y;
  const ahead = (x * player.velocity.x + y * player.velocity.y) / speed;
  const reach = MATCH_SIM_DATA.ball.footOffset;
  if (ahead < 0 || ahead > reach || Math.hypot(x, y) > reach) return false;
  const ballSpeed = (ball.velocity.x * player.velocity.x + ball.velocity.y * player.velocity.y) / speed;
  const remainingGap = ahead - (speed - ballSpeed) * seconds;
  return remainingGap < -MATCH_SIM_DATA.ball.radius;
}

function contactPrecedes(simulation, candidate, earliest) {
  if (!earliest) return true;
  const difference = candidate.fraction - earliest.fraction;
  if (difference < -MATCH_SIM_DATA.clock.epsilon) return true;
  if (difference > MATCH_SIM_DATA.clock.epsilon) return false;
  if (candidate.freeSkill || earliest.freeSkill) return !candidate.freeSkill;
  const passingTeam = simulation.ball.flight?.teamId;
  // Equal-time contested contacts belong to the defender; a planned receiver gets no priority.
  return passingTeam != null && candidate.player.teamId !== passingTeam && earliest.player.teamId === passingTeam;
}

export function simulationContactFraction(player, previous, motion) {
  if (motion.feet) return simulationFeetContactFraction(player, previous, motion);
  const offset = { x: motion.before.position.x - previous.x, y: motion.before.position.y - previous.y };
  const relative = { x: motion.after.position.x - motion.before.position.x - player.position.x + previous.x,
    y: motion.after.position.y - motion.before.position.y - player.position.y + previous.y };
  const interval = circleContactInterval(offset, relative, motion.radius);
  if (!interval) return null;
  if (simulationWallJumpActive(player, motion)) return simulationWallContactFraction(player, interval, motion);
  const seconds = motion.seconds ?? MATCH_SIM_DATA.clock.stepSeconds;
  const { reachableHeight = MATCH_SIM_DATA.ball.reachableHeight } = motion;
  if (predictSimulationBall(motion.before, interval.start * seconds).height <= reachableHeight) return interval.start;
  const descending = simulationBallDescentSeconds(motion.before, reachableHeight) / seconds;
  return descending >= interval.start && descending <= interval.end ? descending : null;
}

function simulationFeetContactFraction(player, previous, motion) {
  const fractions = motion.feet.map(offset => simulationContactFraction({ ...player, position: { x: player.position.x + offset.x, y: player.position.y + offset.y } },
    { x: previous.x + offset.x, y: previous.y + offset.y }, { ...motion, feet: null })).filter(value => value !== null);
  return fractions.length ? Math.min(...fractions) : null;
}

function circleContactInterval(offset, relative, radius = MATCH_SIM_DATA.ball.controlRadius) {
  const squared = relative.x * relative.x + relative.y * relative.y;
  const distance = offset.x * offset.x + offset.y * offset.y - radius * radius;
  if (!squared) return distance <= 0 ? { start: 0, end: 1 } : null;
  const product = offset.x * relative.x + offset.y * relative.y;
  const discriminant = product * product - squared * distance;
  if (discriminant < 0) return null;
  const root = sqrt(discriminant);
  const start = max(0, (-product - root) / squared), end = min(1, (-product + root) / squared);
  return start <= end ? { start, end } : null;
}

function keeperAwaitsShotContact(simulation, player) {
  const shot = simulation.ball.shot;
  if (!shot || shot.saved || shot.rebound || player.slot !== 'GK') return false;
  return simulationPenaltyAreaContains(simulation.teams.find(team => team.id === player.teamId), player.position);
}

// Between two touches the ball is loose, but it is still his team-mate's: nobody else of them takes it, the keeper neither,
// before that man is down or has let it run further than he ever pushes it ahead of him.
function leavesToCarrier(simulation, player) {
  const { carry, position } = simulation.ball;
  if (!usesCareerGameplayRules(simulation) || carry?.teamId !== player.teamId || carry.playerId === player.id) return false;
  const carrier = simulationRuntime(simulation).byId.get(carry.playerId);
  return simulationPlayerAvailable(carrier) && pointDistance(carrier.position, position) <= LONGEST_TOUCH;
}

function playerSegmentStart(runtime, index, motion) {
  const player = runtime.players[index];
  const elapsed = 1 - (motion.seconds ?? MATCH_SIM_DATA.clock.stepSeconds) / MATCH_SIM_DATA.clock.stepSeconds;
  const x = runtime.previousPositions[index * 2], y = runtime.previousPositions[index * 2 + 1];
  return { x: x + (player.position.x - x) * elapsed, y: y + (player.position.y - y) * elapsed };
}

function simulationShotContactRadius(simulation) {
  const shot = simulation.ball.shot;
  return shot && !shot.saved && !shot.rebound ? MATCH_SIM_DATA.shooting.blockRadius : MATCH_SIM_DATA.ball.controlRadius;
}
