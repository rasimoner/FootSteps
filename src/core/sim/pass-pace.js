import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue, pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { paceToRunOut, runOnGrass } from './ground-run.js';
import { groundPassPace } from './pass-flight.js';
import { metresUntilStop } from './ball-rolling.js';

const settings = MATCH_SIM_DATA.passing;

// Both live career modes share this policy; historical laboratory/demo fixtures retain their baseline.
export function simulationPassPace(simulation, option, contact) {
  if (!usesCareerGameplayRules(simulation) || option.lofted || option.restartKind === 'throwIn') return {};
  const distance = pointDistance(option.strikeFrom ?? simulation.ball.position, option.target);
  return { speedLimit: paceToRunOut(distance + runoutOf(option), contact) };
}

// How far it would roll on past the man it is meant for: one that is to come to him at a certain speed says so itself.
function runoutOf({ arrivalSpeed, charge }) {
  if (arrivalSpeed) return metresUntilStop(arrivalSpeed);
  const { tapMetres, chargedMetres, defaultCharge } = settings.groundRunout;
  return tapMetres + (chargedMetres - tapMetres) * clampSimValue(charge ?? defaultCharge, 0, 1);
}

// The way a ball gets along the grass that is struck like this.
export function groundPassRun(simulation, option, { distance, contact }) {
  const { speedLimit = Infinity } = simulationPassPace(simulation, option, contact);
  return runOnGrass({ pace: Math.min(groundPassPace(distance, { powerFactor: option.powerFactor, contact }), speedLimit), above: contact.above });
}

export function capGroundPassSpeed({ velocity, spin }, limit = Infinity) {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed <= limit) return;
  for (const motion of [velocity, spin]) for (const axis of Object.keys(motion)) motion[axis] *= limit / speed;
}
