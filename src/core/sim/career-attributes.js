import BALANCE from '../../data/balance.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue } from './geometry.js';

const { careerRealism, attributeKind, fitnessSensitivity } = BALANCE.engine;
const { minimum, maximum } = MATCH_SIM_DATA.attributes;
const readinessSettings = Object.entries(careerRealism.readiness);

export function careerTraitProfile(source) {
  const profile = { age: Number.isFinite(source.age) ? source.age : careerRealism.ageDefault };
  for (const [key,setting] of readinessSettings) {
    profile[key] = Number.isFinite(source[key]) ? clampSimValue(source[key], minimum, maximum) : setting.baseline;
  }
  return profile;
}

export function careerAgeFactor(attributes, skill) {
  if (!attributes.careerTraits) return 1;
  const traits = attributes.careerTraits, setting = careerRealism.age[skill];
  if (!setting) return 1;
  const years = setting.younger ? setting.start - traits.age : traits.age - setting.start;
  return 1 - Math.min(setting.maximumLoss, Math.max(0, years) * setting.slope);
}

export function careerAgeFatigueFactor(attributes) {
  if (!attributes.careerTraits) return 1;
  const setting = careerRealism.fatigueAge;
  return clampSimValue(1 + (attributes.careerTraits.age - setting.reference) * setting.slope, setting.minimum, setting.maximum);
}

function fatigueSkillFactor(attributes, kind) {
  const loss = (clampSimValue(maximum - attributes.fitness, minimum, maximum) / maximum) ** careerRealism.fatigueExponent;
  return 1 - fitnessSensitivity[kind] * loss * careerRealism.skillFatigueScale;
}

function readinessFactor(traits) {
  let readiness = 0;
  for (const [key,setting] of readinessSettings) readiness += (traits[key] - setting.baseline) * setting.weight;
  return 1 + clampSimValue(readiness, -careerRealism.readinessLimit, careerRealism.readinessLimit);
}

export function effectiveCareerSkill(player, key) {
  const attributes = player.attributes;
  return attributes.careerTraits ? careerSkillWithTraits(attributes, key) : attributes[key];
}

function careerSkillWithTraits(attributes, key) {
  const kind = attributeKind[key] ?? 'tech';
  const readiness = kind === 'phys' ? 1 : readinessFactor(attributes.careerTraits);
  return clampSimValue(attributes[key] * careerAgeFactor(attributes, key) * fatigueSkillFactor(attributes, kind) * readiness, minimum, maximum);
}

export function effectiveCareerKeeperSkill(player, key) {
  const attributes = player.attributes;
  return attributes.careerTraits ? keeperSkillWithTraits(attributes, key) : attributes.gk[key];
}

function keeperSkillWithTraits(attributes, key) {
  return clampSimValue(attributes.gk[key] * careerAgeFactor(attributes, 'keeper') * fatigueSkillFactor(attributes, 'tech') * readinessFactor(attributes.careerTraits), minimum, maximum);
}

export function careerOffBallSkill(player) {
  if (!player.attributes.careerTraits) return player.attributes.positioning;
  const weight = careerRealism.offBallWeight;
  return effectiveCareerSkill(player, 'positioning') * (1 - weight) + effectiveCareerSkill(player, 'offBall') * weight;
}

export function adjustCareerMorale(player, delta) {
  const traits = player.attributes.careerTraits;
  if (!traits) return false;
  const morale = clampSimValue(traits.morale + delta, minimum, maximum);
  const changed = morale !== traits.morale;
  traits.morale = morale;
  return changed;
}
