import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { paceToRunOut } from './ball-launch.js';

const settings = MATCH_SIM_DATA.passing;

// Both live career modes share this policy; historical laboratory/demo fixtures retain their baseline.
export function simulationPassPace(simulation, option, contact) {
  if (!usesCareerGameplayRules(simulation) || option.lofted || option.restartKind === 'throwIn') return {};
  const { tapMetres, chargedMetres, defaultCharge } = settings.groundRunout;
  const charge = clampSimValue(option.charge ?? defaultCharge, 0, 1);
  const runout = tapMetres + (chargedMetres - tapMetres) * charge;
  const distance = pointDistance(simulation.ball.position, option.target);
  return { speedLimit: paceToRunOut(distance + runout, contact) };
}

export function capGroundPassSpeed({ velocity, spin }, limit) {
  if (limit == null) return;
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed <= limit) return;
  for (const motion of [velocity, spin]) for (const axis of Object.keys(motion)) motion[axis] *= limit / speed;
}
