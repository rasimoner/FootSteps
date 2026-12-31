import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import AERIAL from '../../data/aerial-play.json';
import { planCornerRuns } from './corner-plan.js';
import { nearestKnownContact } from './known-lobs.js';
import { simulationPassFlight } from './pass-flight.js';
import { curlShare, strikeContactOn } from './strike-contact.js';
import { pointDistance } from './geometry.js';
import { emitSimulationEvent } from './ball-events.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

export function planSimulationCross(simulation, taker) {
  const settings = RESTART_DATA.delivery;
  if (deliverySkill(taker) < settings.minimumSkill) return { kind: 'short' };
  const team = simulation.teams.find(team => team.id === taker.teamId);
  const spot = settings.runnerPositions[0], target = { x: spot.x * team.direction, y: spot.y };
  const receiver = runnersOf(team, taker).sort((a, b) => deliveryDistance(a, target) - deliveryDistance(b, target))[0];
  return receiver ? { kind: 'cross', target, receiverId: receiver.id } : { kind: 'short' };
}

/* A corner in a career match: the computer has its best headers of a ball run for it, wherever they come from, and serves one of them; the player finds
   those there who are near, and the middle one is meant unless he says otherwise. */
export function planCareerCorner(simulation, taker, { spot, isPlayers }) {
  const team = simulation.teams.find(({ id }) => id === taker.teamId), plan = { runners: runnersOf(team, taker), side: Math.sign(spot.y) || 1 };
  if (isPlayers) return planCornerRuns(simulation, team, { ...plan, cost: deliveryDistance, served: 'centre', offersShort: true }) ?? { kind: 'short' };
  if (deliverySkill(taker) < RESTART_DATA.delivery.minimumSkill) return { kind: 'short' };
  return planCornerRuns(simulation, team, { ...plan, cost: cornerTargetCost }) ?? { kind: 'short' };
}

const runnersOf = (team, taker) => team.players.filter(player => player.slot !== 'GK' && player.id !== taker.id && !player.sentOff);

const deliverySkill = taker => (effectiveCareerSkill(taker, 'passing') + effectiveCareerSkill(taker, 'technique')) / (2 * MATCH_SIM_DATA.attributes.maximum);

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

// As high as a man gets his head to with a leap.
function arrivalHeight(simulation, owner, option) {
  if (!simulationCrossCandidate(simulation, owner, option)) return 0;
  return usesCareerGameplayRules(simulation) ? AERIAL.cross.arrivalHeight : RESTART_DATA.delivery.arrivalHeight;
}

// The usual lob that this one flies like, near enough to look at whether it gets there; null for one that is headed or struck harder.
export function knownLob(simulation, owner, option) {
  if (!option.lofted || option.startHeight || (option.powerFactor ?? 1) !== 1) return null;
  return { arrivalHeight: arrivalHeight(simulation, owner, option), contact: nearestKnownContact(deliveryContact(simulation, owner, option)) };
}

// Where the boot meets the ball. One that is thrown or headed has no boot on it.
export function deliveryContact(simulation, owner, option) {
  if (option.restartKind === 'throwIn') return strikeContactOn('thrown');
  if (option.style === 'header') return strikeContactOn('header');
  if (simulationCrossCandidate(simulation, owner, option)) return crossContact(simulation, owner, option);
  return strikeContactOn(option.lofted ? 'loft' : 'pass', option.strike);
}

/* A corner that bends away from the goal sets out towards the goal line, and over it when it bends far: he puts less on that one. */
function crossContact(simulation, owner, { strike, restartKind }) {
  const contact = strikeContactOn('cross', strike, curlShare(owner));
  if (restartKind !== 'corner' || !usesCareerGameplayRules(simulation)) return contact;
  const { direction } = simulation.teams.find(({ id }) => id === owner.teamId), bendsAway = contact.right * simulation.ball.position.y * direction > 0;
  return bendsAway ? { ...contact, right: contact.right * AERIAL.cross.bendsAwayShare } : contact;
}

export function recordSimulationCross(simulation, owner, option) {
  if (!simulationCrossCandidate(simulation, owner, option)) return;
  const ball = simulation.ball;
  ball.flight.cross = true;
  if (usesCareerGameplayRules(simulation)) simulation.events[ball.flight.eventIndex].cross = true;
  ball.flight.crossEventIndex = emitSimulationEvent(simulation, { type: 'cross', fromId: owner.id, toId: option.toId, teamId: owner.teamId,
    fromPos: { ...ball.position }, toPos: { ...option.target }, height: ball.height, restartKind: option.restartKind });
}
