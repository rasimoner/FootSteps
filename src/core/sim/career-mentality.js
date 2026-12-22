import BALANCE from '../../data/balance.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue } from './geometry.js';

const settings = BALANCE.careerMentality;

function mentalityProfile(simulation, team) {
  return settings.profiles[usesCareerGameplayRules(simulation) ? team.tactics.mentality : 'Dengeli'] ?? settings.profiles.Dengeli;
}

export function careerMentalityAdvance(simulation, team) {
  return mentalityProfile(simulation, team).advance;
}

export function careerMentalityPassPreference(simulation, team) {
  const profile = mentalityProfile(simulation, team);
  if (!profile.progressWeight && !profile.safetyWeight) return null;
  return option => mentalityPassValue(team, option, profile);
}

function mentalityPassValue(team, option, profile) {
  const progress = (option.target.x - option.fromPos.x) * team.direction;
  const bounded = clampSimValue(progress, -settings.progressCap, settings.progressCap);
  const safety = clampSimValue(option.minimumMargin, 0, settings.safetyCap);
  return bounded * profile.progressWeight + safety * profile.safetyWeight;
}
