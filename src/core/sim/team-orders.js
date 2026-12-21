import BALANCE from '../../data/balance.json';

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
