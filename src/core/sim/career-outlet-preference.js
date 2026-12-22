import { careerMentalityPassPreference } from './career-mentality.js';
import { careerCrossPassPreference } from './career-cross-choice.js';

export function careerOutletPreference(simulation, team, owner) {
  const mentality = careerMentalityPassPreference(simulation, team);
  const cross = careerCrossPassPreference(simulation, team, owner);
  if (!mentality || !cross) return mentality ?? cross;
  return option => mentality(option) + cross(option);
}
