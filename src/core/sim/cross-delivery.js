import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { nearestKnownContact } from './known-lobs.js';
import { simulationPassFlight } from './pass-flight.js';
import { curlShare, strikeContactOn } from './strike-contact.js';
import { pointDistance } from './geometry.js';
import { emitSimulationEvent } from './ball-events.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

export function planSimulationCross(simulation, taker, aerialTarget = false) {
  const settings = RESTART_DATA.delivery;
  const skill = (effectiveCareerSkill(taker, 'passing') + effectiveCareerSkill(taker, 'technique')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  if (skill < settings.minimumSkill) return { kind: 'short' };
  const team = simulation.teams.find(team => team.id === taker.teamId);
  return simulationBoxDelivery(team, taker.id, aerialTarget ? cornerTargetCost : undefined);
}

export function simulationBoxDelivery(team, takerId, cost = deliveryDistance) {
  const spot = RESTART_DATA.delivery.runnerPositions[0];
  const target = { x: spot.x * team.direction, y: spot.y };
  const runners = team.players.filter(player => player.slot !== 'GK' && player.id !== takerId && !player.sentOff);
  const receiver = runners.sort((a, b) => cost(a, target) - cost(b, target))[0];
  return receiver ? { kind: 'cross', target, receiverId: receiver.id } : { kind: 'short' };
}

function deliveryDistance(player, target) {
  return pointDistance(player.position, target);
}

function cornerTargetCost(player, target) {
  const { maximumAerialCreditMetres, weights } = RESTART_DATA.delivery.cornerTarget;
  const aerialSkill = Object.entries(weights).reduce((sum, [key, weight]) => sum + weight * effectiveCareerSkill(player, key), 0);
  return deliveryDistance(player, target) - maximumAerialCreditMetres * aerialSkill / MATCH_SIM_DATA.attributes.maximum;
}

export function simulationCrossCandidate(simulation, owner, option) {
  if (!simulation.clock.pauseHalfPreparation || !option.lofted) return false;
  if (option.cross) return true;
  const settings = RESTART_DATA.delivery, team = simulation.teams.find(team => team.id === owner.teamId);
  return owner.position.x * team.direction >= settings.openPlayX && Math.abs(owner.position.y) >= settings.wideY
    && option.target.x * team.direction >= settings.minimumTargetX && Math.abs(option.target.y) <= settings.maximumTargetY;
}

export function simulationDeliveryFlight(simulation, owner, option) {
  return simulationPassFlight(option.strikeFrom ?? simulation.ball.position, option.target, { lofted: !!option.lofted, startHeight: option.startHeight, powerFactor: option.powerFactor,
    arrivalHeight: arrivalHeight(simulation, owner, option), contact: deliveryContact(simulation, owner, option) });
}

const arrivalHeight = (simulation, owner, option) => simulationCrossCandidate(simulation, owner, option) ? RESTART_DATA.delivery.arrivalHeight : 0;

// The usual lob that this one flies like, near enough to look at whether it gets there; null for one that is headed or struck harder.
export function knownLob(simulation, owner, option) {
  if (!option.lofted || option.startHeight || (option.powerFactor ?? 1) !== 1) return null;
  return { arrivalHeight: arrivalHeight(simulation, owner, option), contact: nearestKnownContact(deliveryContact(simulation, owner, option)) };
}

// Where the boot meets the ball. One that is thrown or headed has no boot on it.
export function deliveryContact(simulation, owner, option) {
  if (option.restartKind === 'throwIn') return strikeContactOn('thrown');
  if (option.style === 'header') return strikeContactOn('header');
  if (simulationCrossCandidate(simulation, owner, option)) return strikeContactOn('cross', option.strike, curlShare(owner));
  return strikeContactOn(option.lofted ? 'loft' : 'pass', option.strike);
}

export function recordSimulationCross(simulation, owner, option) {
  if (!simulationCrossCandidate(simulation, owner, option)) return;
  const ball = simulation.ball;
  ball.flight.cross = true;
  if (usesCareerGameplayRules(simulation)) simulation.events[ball.flight.eventIndex].cross = true;
  ball.flight.crossEventIndex = emitSimulationEvent(simulation, { type: 'cross', fromId: owner.id, toId: option.toId, teamId: owner.teamId,
    fromPos: { ...ball.position }, toPos: { ...option.target }, height: ball.height, restartKind: option.restartKind });
}
