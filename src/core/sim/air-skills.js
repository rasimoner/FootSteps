import SKILL_DATA from '../../data/match-sim-skills.json';
import { movesFor } from '../players/move-eligibility.js';
import { beginSimulationCarrySkill } from './ground-skills.js';
import { simulationSkillSituation, nearestSimulationSkillDefender } from './ground-skill-choice.js';
import { predictSimulationBall, simulationBallLandingSeconds } from './ball-physics.js';
import { canStartMultiAirSkill, airSkillRelativePoint } from './multi-air-contact.js';
import { usesNaturalMatchClock } from './simulation-clock.js';
import { fitCarryTarget } from './dribble-evaluation.js';

export function beginSimulationAirSkill(simulation, owner, choice) {
  return !!SKILL_DATA.air[choice.kind] && beginSimulationCarrySkill(simulation, owner, choice);
}

export function prepareSimulationMultiAirChoice(simulation, owner) {
  if (!usesNaturalMatchClock(simulation) || simulation.ball.ownerId !== owner.id) return false;
  const choice = chooseSimulationAirSkill(simulation, owner);
  const pattern = SKILL_DATA.air[choice?.kind];
  return !!pattern?.contacts.some(phase => phase.freeContact) && beginSimulationAirSkill(simulation, owner, choice);
}

export function chooseSimulationAirSkill(simulation, owner) {
  if (!simulationSkillSituation(simulation, owner) || owner.attributes.technique < SKILL_DATA.airAbility) return null;
  if (Math.hypot(owner.velocity.x, owner.velocity.y) > SKILL_DATA.airMaximumSpeed) return null;
  const defender = nearestSimulationSkillDefender(simulation, owner);
  if (!defender) return null;
  const rating = movesFor(name => owner.attributes[name] ?? 0, owner.slot);
  const preferred = preferredAirMove(simulation, owner, { defender, rating });
  return preferred ? { kind: preferred, defenderId: defender.id } : null;
}

function preferredAirMove(simulation, owner, { defender, rating }) {
  const tune = SKILL_DATA.multiAirChoice;
  const { forward, lateral } = airSkillRelativePoint(owner, defender.position, owner.heading);
  if (usesNaturalMatchClock(simulation) && canStartMultiAirSkill(simulation, owner, SKILL_DATA.air.rainbow)) {
    if (rating.moves.includes('juggle') && forward >= tune.juggleMinimumAhead && Math.abs(lateral) >= tune.juggleMinimumLateral) return 'juggle';
    if (rating.moves.includes('rainbow') && forward >= tune.rainbowMinimumAhead && Math.abs(lateral) <= tune.rainbowMaximumLateral) return 'rainbow';
  }
  return rating.moves.includes('sombrero') ? 'sombrero' : null;
}

export function simulationSkillLandingTarget(ball) {
  return fitCarryTarget(predictSimulationBall(ball, simulationBallLandingSeconds(ball)).position);
}

