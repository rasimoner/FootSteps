import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

// The decision heuristic retains angle, keeper displacement and body shape.
// Calibrate its reporting contribution against measured career-rule shots.
export function calibratedOpenPlayExpectedGoals(option) {
  const { minimumXg, maximumXg, openPlayReporting: settings } = MATCH_SIM_DATA.shooting;
  const original = clampSimValue(option.xg, minimumXg, maximumXg);
  const logOdds = Math.log(original / (1 - original));
  const distance = (option.distance - settings.distanceCentre) / settings.distanceScale;
  const calibrated = settings.intercept + settings.originalLogOddsWeight * logOdds
    - settings.distanceCost * distance - settings.blockedCost * option.blocked - settings.pressureCost * option.pressure;
  return clampSimValue(1 / (1 + Math.exp(-calibrated)), minimumXg, maximumXg);
}

export function reportOpenPlayShot(simulation, option) {
  if (!usesCareerGameplayRules(simulation)) return;
  updateSimulationShotExpectedGoals(simulation, calibratedOpenPlayExpectedGoals(option));
}

export function updateSimulationShotExpectedGoals(simulation, expectedGoals) {
  if (!usesCareerGameplayRules(simulation)) return;
  const shot = simulation.ball.shot, event = simulation.events[shot.eventIndex];
  if (event.evaluationXg != null) return;
  event.evaluationXg = event.xg;
  simulation.statistics.teams[shot.teamId].xg += expectedGoals - event.xg;
  event.xg = expectedGoals;
}
