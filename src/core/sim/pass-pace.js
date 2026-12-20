import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

const settings = MATCH_SIM_DATA.passing;

// Both live career modes share this policy; historical laboratory/demo fixtures retain their baseline.
export function simulationPassPace(simulation, option) {
  if (!usesCareerGameplayRules(simulation)) return {};
  if (option.lofted) return { landingSpeedFactor: settings.loftLandingSpeedFactor };
  if (option.restartKind === 'throwIn') return {};
  const { tapMetres, chargedMetres, defaultCharge } = settings.groundRunout;
  const charge = clampSimValue(option.charge ?? defaultCharge, 0, 1);
  const runout = tapMetres + (chargedMetres - tapMetres) * charge;
  const distance = pointDistance(simulation.ball.position, option.target);
  return { speedLimit: Math.sqrt(2 * MATCH_SIM_DATA.ball.rollingDeceleration * (distance + runout)) };
}

export function capGroundPassSpeed(velocity, limit) {
  if (limit == null) return;
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed <= limit) return;
  velocity.x *= limit / speed;
  velocity.y *= limit / speed;
}
