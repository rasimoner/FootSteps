import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { simulationRuntime } from './simulation-runtime.js';
import { planningDistance, subtractPoints } from './geometry.js';
import { simulationTackleContact } from './tackle-contact.js';
import { emitSimulationEvent, settleSimulationPass } from './ball-events.js';
import { acquireSimulationBall, followSimulationBallOwner } from './ball-possession.js';
import { beginSimulationControl } from './first-control.js';
import { recordSimulationFoul } from './refereeing.js';
import { endSimulationCarry } from './dribbling.js';
import { simulationDurationTicks, simulationPlayerAvailable } from './duel-state.js';
import { agilityOf, balanceLostTo, loseBalance } from './unsteady.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { rollingAlong } from './ball-motion.js';

export function resolveSimulationTackle(simulation, attempt) {
  if (simulation.ball.heldBy != null) return null;
  const players = simulationRuntime(simulation).byId;
  const defender = players.get(attempt.defenderId), victim = players.get(attempt.victimId);
  const modern = usesCareerGameplayRules(simulation);
  const contact = simulationTackleContact({ ...attempt, slidingLegContact: modern && attempt.kind === 'sliding', ball: simulation.ball, victim });
  const secondContact = hitsPlayerAfterBall(contact);
  const reckless = secondContact && isRecklessSpeed(attempt);
  const result = tackleResult(simulation, defender, { kind: attempt.kind, contact });
  logTackle(simulation, attempt, { contact, victim, secondContact, reckless, result });
  recordTackleStatistics(simulation, defender, result);
  simulation.defending.lastContact = { ...contact, time: simulation.time, defenderId: defender.id, victimId: victim.id };
  if ((modern || attempt.interactive) && result === 'loose') {
    simulation.defending.lastContact.recoverTick = simulation.tick + victim.limits.reactionTicks;
  }
  finishTackleRecovery(simulation, defender, attempt.kind);
  shakeBalance(simulation, { defender, victim, attempt, contact, reckless });
  if (contact.contact === 'ball') takeTackledBall(simulation, defender, { result, attempt });
  if (contact.contact === 'player' || reckless) recordSimulationFoul(simulation, defender, { victim, kind: attempt.kind, speed: attempt.speed });
  return contact;
}

// He keeps the ball if he has got his foot round it. At the end of his leg he only just toes it away.
function tackleResult(simulation, defender, { kind, contact }) {
  if (contact.contact !== 'ball') return 'missed';
  const { ball } = simulation, reach = usesCareerGameplayRules(simulation) ? BODY_DATA.taking.lungeMetres : MATCH_SIM_DATA.ball.controlRadius;
  return kind !== 'sliding' && planningDistance(defender.position, ball.position) <= reach ? 'won' : 'loose';
}

function logTackle(simulation, attempt, { contact, victim, secondContact, reckless, result }) {
  emitSimulationEvent(simulation, { type: 'tackle', fromId: attempt.defenderId, toId: victim.id,
    fromPos: { ...attempt.from }, toPos: { ...contact.position }, kind: attempt.kind, result, contact: contact.contact,
    ...(attempt.kind === 'standing' && attempt.interactive ? { manualStanding: true } : {}),
    ...(attempt.kind === 'sliding' ? { victimHeading: victim.heading } : {}),
    ...(attempt.modern ? { followThroughContact: secondContact } : {}),
    bodyContact: reckless, speed: attempt.speed, success: contact.contact === 'ball',
    ballPosition: { ...simulation.ball.position }, victimPosition: { ...victim.position }, victimSpeed: attempt.victimSpeed,
    preparationSeconds: attempt.preparationSeconds, distance: attempt.distance });
}

function recordTackleStatistics(simulation, defender, result) {
  const stats = simulation.statistics.teams[defender.teamId];
  stats.tackles++;
  if (result === 'won') stats.tacklesWon++;
  if (result === 'missed') stats.tacklesMissed++;
  if (result === 'loose') stats.tacklesLoose++;
}

function finishTackleRecovery(simulation, defender, kind) {
  const settings = MATCH_SIM_DATA.duels;
  // The player decides for himself when it is time to try again, and pays for a bad moment with his balance.
  const { cooldownSeconds } = defender.duel.tackle?.manual ? PLAYER_DEFENCE.tackle : settings;
  defender.duel.tackle = null;
  defender.duel.nextTackleTick = simulation.tick + simulationDurationTicks(cooldownSeconds);
  if (kind !== 'sliding') { defender.duel.state = 'jockey'; return; }
  defender.duel.state = 'grounded';
  defender.duel.untilTick = simulation.tick + simulationDurationTicks(settings.recoveryMinimumSeconds + (1 - agilityOf(defender)) * settings.recoverySkillSeconds);
}

/* Who hits nothing has put his weight into it and stumbles on. Who is hit on the legs goes down on one knee or falls, by how
   hard it was; a boot that has played the ball first and only brushes him leaves him on his feet. */
function shakeBalance(simulation, { defender, victim, attempt, contact, reckless }) {
  if (!usesCareerGameplayRules(simulation)) return;
  const { kind, speed, from, to } = attempt;
  if (contact.contact === 'none' && kind === 'standing') loseBalance(simulation, defender, { kind: 'lunge', thrown: subtractPoints(to, from) });
  if (contact.contact !== 'player' && !reckless || victim.slot === 'GK' || !simulationPlayerAvailable(victim)) return;
  const fall = balanceLostTo('tackleSpeed', speed + Number(kind === 'sliding') * BODY_DATA.legs.slideAddsSpeed);
  if (fall) loseBalance(simulation, victim, { kind: fall, thrown: trippedWay(victim, subtractPoints(to, from)) });
}

// His body goes on the way he ran, over the leg that has been taken from under him; one who stands goes the way of the boot.
function trippedWay({ velocity }, { x, y }) {
  const share = BODY_DATA.legs.sweepSpeed / Math.max(Math.hypot(x, y), Number.EPSILON);
  return { x: velocity.x + x * share, y: velocity.y + y * share };
}

function takeTackledBall(simulation, defender, { result, attempt }) {
  settleSimulationPass(simulation, { position: simulation.ball.position, controlled: result === 'won', playerId: defender.id, teamId: defender.teamId });
  endSimulationCarry(simulation);
  simulation.ball.flight = null;
  if (result === 'won') { controlTackledBall(simulation, defender); return; }
  const direction = Math.atan2(attempt.to.y - attempt.from.y, attempt.to.x - attempt.from.x);
  const speed = Math.max(MATCH_SIM_DATA.ball.firstTouch.minimumDeflectionSpeed, attempt.speed * MATCH_SIM_DATA.duels.looseSpeedFactor);
  Object.assign(simulation.ball, rollingAlong({ x: Math.cos(direction) * speed, y: Math.sin(direction) * speed }), { ownerId: null,
    lastTouchId: defender.id, lastTouchTeamId: defender.teamId, excludedId: defender.id, controlAfterTick: defender.duel.untilTick });
}

// It is his where the boot has met it, and comes to his feet from there.
function controlTackledBall(simulation, defender) {
  const position = { ...simulation.ball.position };
  acquireSimulationBall(simulation, defender);
  if (!usesCareerGameplayRules(simulation)) return;
  beginSimulationControl(simulation, defender, { time: simulation.time, touching: { position, height: 0, verticalVelocity: 0 } });
  followSimulationBallOwner(simulation);
}

function isRecklessSpeed(attempt) {
  const settings = MATCH_SIM_DATA.duels;
  const threshold = attempt.kind === 'sliding' ? settings.recklessSlideSpeed : settings.recklessStandingSpeed;
  return attempt.speed >= threshold;
}

function hitsPlayerAfterBall(contact) {
  return contact.contact === 'ball' && Number.isFinite(contact.bodyFraction) && contact.bodyFraction > contact.fraction;
}
