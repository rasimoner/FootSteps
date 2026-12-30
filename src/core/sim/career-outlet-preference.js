import { careerMentalityPassPreference } from './career-mentality.js';
import { careerCrossPassPreference } from './career-cross-choice.js';
import { breakPassPreference } from './fast-break.js';
import { pressedOutletPreference } from './pressed-outlet.js';
import { characterPassPreference } from './team-character.js';
import { careerTeamOrderPassPreference } from './team-orders.js';

export function careerOutletPreference(simulation, team, owner) {
  return [careerMentalityPassPreference(simulation, team), careerCrossPassPreference(simulation, team, owner), careerTeamOrderPassPreference(simulation, team),
    pressedOutletPreference(simulation, team, owner), breakPassPreference(simulation, team), characterPassPreference(simulation, team)].reduce(combinePreferences, null);
}

function combinePreferences(left, right) {
  if (!left || !right) return left ?? right;
  return option => left(option) + right(option);
}
