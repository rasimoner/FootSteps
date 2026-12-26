import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime } from './simulation-runtime.js';
import { planningDistance } from './geometry.js';
import { simulationTackleContact } from './tackle-contact.js';
import { emitSimulationEvent, settleSimulationPass } from './ball-events.js';
import { acquireSimulationBall, followSimulationBallOwner } from './ball-possession.js';
import { beginSimulationControl } from './first-control.js';
import { recordSimulationFoul } from './refereeing.js';
import { endSimulationCarry } from './dribbling.js';
import { simulationDurationTicks } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

export function resolveSimulationTackle(simulation, attempt) {
  if (simulation.ball.heldBy != null) return null;
  const players = simulationRuntime(simulation).byId;
  const defender = players.get(attempt.defenderId), victim = players.get(attempt.victimId);
  const modern = usesCareerGameplayRules(simulation);
  const contact = simulationTackleContact({ ...attempt, slidingLegContact: modern && attempt.kind === 'sliding', ball: simulation.ball, victim });
  const secondContact = hitsPlayerAfterBall(contact);
  const reckless = secondContact && isRecklessSpeed(attempt);
  const result = tackleResult(simulation.ball, defender, { kind: attempt.kind, contact });
  logTackle(simulation, attempt, { contact, victim, secondContact, reckless, result });
  recordTackleStatistics(simulation, defender, result);
  simulation.defending.lastContact = { ...contact, time: simulation.time, defenderId: defender.id, victimId: victim.id };
  if ((modern || attempt.interactive) && result === 'loose') {
    simulation.defending.lastContact.recoverTick = simulation.tick + victim.limits.reactionTicks;
  }
  finishTackleRecovery(simulation, defender, attempt.kind);
  if (contact.contact === 'ball') takeTackledBall(simulation, defender, { result, attempt });
  if (contact.contact === 'player' || reckless) recordSimulationFoul(simulation, defender, { victim, kind: attempt.kind, speed: attempt.speed });
  return contact;
}

function tackleResult(ball, defender, { kind, contact }) {
  if (contact.contact !== 'ball') return 'missed';
  const close = planningDistance(defender.position, ball.position) <= MATCH_SIM_DATA.ball.controlRadius;
  return kind !== 'sliding' && close ? 'won' : 'loose';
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
  defender.duel.tackle = null;
  defender.duel.nextTackleTick = simulation.tick + simulationDurationTicks(settings.cooldownSeconds);
  if (kind !== 'sliding') { defender.duel.state = 'jockey'; return; }
  const skill = (defender.attributes.acceleration + defender.attributes.fitness) / (2 * MATCH_SIM_DATA.attributes.maximum);
  defender.duel.state = 'grounded';
  defender.duel.untilTick = simulation.tick + simulationDurationTicks(settings.recoveryMinimumSeconds + (1 - skill) * settings.recoverySkillSeconds);
}

function takeTackledBall(simulation, defender, { result, attempt }) {
  settleSimulationPass(simulation, { position: simulation.ball.position, controlled: result === 'won', playerId: defender.id, teamId: defender.teamId });
  endSimulationCarry(simulation);
  simulation.ball.flight = null;
  if (result === 'won') { controlTackledBall(simulation, defender); return; }
  const direction = Math.atan2(attempt.to.y - attempt.from.y, attempt.to.x - attempt.from.x);
  const speed = Math.max(MATCH_SIM_DATA.ball.firstTouch.minimumDeflectionSpeed, attempt.speed * MATCH_SIM_DATA.duels.looseSpeedFactor);
  Object.assign(simulation.ball, { ownerId: null, velocity: { x: Math.cos(direction) * speed, y: Math.sin(direction) * speed },
    lastTouchId: defender.id, lastTouchTeamId: defender.teamId, excludedId: defender.id, controlAfterTick: defender.duel.untilTick });
}

// It is his where the boot has met it, and comes to his feet from there.
function controlTackledBall(simulation, defender) {
  const position = { ...simulation.ball.position };
  acquireSimulationBall(simulation, defender);
  if (!usesCareerGameplayRules(simulation)) return;
  beginSimulationControl(simulation, { player: defender, fraction: 1, previous: defender.position }, { time: simulation.time, touching: { position, height: 0, verticalVelocity: 0 } });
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
