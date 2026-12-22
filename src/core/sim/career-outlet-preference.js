import { careerMentalityPassPreference } from './career-mentality.js';
import { careerCrossPassPreference } from './career-cross-choice.js';
import { careerTeamOrderPassPreference } from './team-orders.js';

export function careerOutletPreference(simulation, team, owner) {
  const mentality = careerMentalityPassPreference(simulation, team);
  const cross = careerCrossPassPreference(simulation, team, owner);
  const order = careerTeamOrderPassPreference(simulation, team);
  if (!order) return combinePreferences(mentality, cross);
  return combinePreferences(combinePreferences(mentality, cross), order);
}

function combinePreferences(left, right) {
  if (!left || !right) return left ?? right;
  return option => left(option) + right(option);
}
