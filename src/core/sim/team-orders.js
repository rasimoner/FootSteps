import BALANCE from '../../data/balance.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue } from './geometry.js';

const ordersByTeam = new WeakMap();
const settings = BALANCE.careerTeamTactics;

// Career already saves its order list. Keep the motor projection out of checkpoints.
export function setSimulationTeamOrders(team, orders = []) {
  ordersByTeam.set(team, {
    compact: orders.includes('compact'),
    tempo: orders.findLast(order => order === 'quick' || order === 'patience'),
  });
}

export function compactDefensiveLength(team) {
  return ordersByTeam.get(team)?.compact ? settings.compactLengthScale : 1;
}

export function quickOutletDepth(team) {
  return team.phase === 'winning' && ordersByTeam.get(team)?.tempo === 'quick' ? settings.quickDepth : 0;
}

export function patientOutletDepth(team) {
  return team.phase === 'possession' && ordersByTeam.get(team)?.tempo === 'patience' ? settings.patientOutletDepth : 0;
}

export function careerTeamOrderPassPreference(simulation, team) {
  const order = ordersByTeam.get(team)?.tempo;
  if (!order || !canRankTeamOrderPass(simulation)) return null;
  if (order === 'quick' && team.phase === 'winning') return option => quickPassValue(team, option);
  if (order === 'patience' && (team.phase === 'possession' || team.phase === 'winning')) return patientPassValue;
  return null;
}

function canRankTeamOrderPass(simulation) {
  return usesCareerGameplayRules(simulation) && simulation.match.phase === 'playing'
    && !simulation.ball.restart && !simulation.referee.stoppage && !simulation.passing.requested;
}

function safeOutlet(option) {
  return option.visible && option.reachable && option.safe;
}

function quickPassValue(team, option) {
  if (!safeOutlet(option)) return 0;
  const { quickProgressCap, quickProgressWeight } = settings.passPreferences;
  const progress = (option.target.x - option.fromPos.x) * team.direction;
  return clampSimValue(progress, 0, quickProgressCap) * quickProgressWeight;
}

function patientPassValue(option) {
  if (!safeOutlet(option)) return 0;
  const { patientDistanceCap, patientDistanceWeight, patientSafetyCap, patientSafetyWeight } = settings.passPreferences;
  const nearby = clampSimValue(patientDistanceCap - option.distance, 0, patientDistanceCap);
  const safety = clampSimValue(option.minimumMargin, 0, patientSafetyCap);
  return nearby * patientDistanceWeight + safety * patientSafetyWeight;
}
