import { effectiveCareerKeeperSkill } from './career-attributes.js';
import { simulationRuntime } from './simulation-runtime.js';
import { simulationShotGoalProjection } from './shot-trajectory.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { predictSimulationBall } from './ball-physics.js';
import { activeScorpionPlan, evaluateScorpionContact, planSimulationScorpion } from './keeper-scorpion.js';
import { clampSimValue } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

export function armSimulationKeepers(simulation) {
  const shot = simulation.ball.shot;
  for (const team of simulation.teams) {
    if (team.id === shot.teamId) continue;
    const keeper = team.players.find(player => player.slot === 'GK' && !player.sentOff);
    if (keeper) armKeeper(simulation, keeper);
  }
}

function armKeeper(simulation, keeper) {
  if (keeper.duel.state === 'grounded' && keeper.keeper.mode === 'scorpion') return;
  const settings = MATCH_SIM_DATA.goalkeeper;
  const reflexes = effectiveCareerKeeperSkill(keeper, 'reflexes') / MATCH_SIM_DATA.attributes.maximum;
  const delay = settings.reactionMinimum + (1 - reflexes) * settings.reactionSkillSeconds
    + (keeper.keeper.setSeconds >= settings.setSeconds ? 0 : settings.unsetDelay);
  const ball = simulation.ball;
  const arrival = simulationShotGoalProjection(simulation) ?? ball, event = simulation.events[ball.shot.eventIndex];
  const struckAt = event.strike ? event.time : simulation.time;
  keeper.keeper = { ...keeper.keeper, shotIndex: ball.shot.eventIndex, reactionAt: struckAt + delay,
    launchPosition: { ...keeper.position }, launchMode: keeper.keeper.mode, target: { ...arrival.position, height: arrival.height }, mode: 'reacting' };
  event.keeper = { set: keeper.keeper.setSeconds >= settings.setSeconds, reactionSeconds: delay,
    distance: Math.hypot(ball.position.x - keeper.position.x, ball.position.y - keeper.position.y),
    lateralDistance: Math.abs(arrival.position.y - keeper.position.y), contact: false, saved: false };
  const scorpion = planSimulationScorpion(simulation, keeper, event);
  if (scorpion) event.keeper.scorpion = scorpion;
}

export function simulationKeeperReach(keeper, time) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  const reflexes = effectiveCareerKeeperSkill(keeper, 'reflexes') / MATCH_SIM_DATA.attributes.maximum;
  const acceleration = keeper.attributes.acceleration / MATCH_SIM_DATA.attributes.maximum;
  const active = keeper.keeper.shotIndex == null ? 0 : Math.max(0, time - keeper.keeper.reactionAt);
  const extension = Math.min(settings.maximumDiveReach, active * keeperDiveSpeed(reflexes, acceleration));
  return { horizontal: keeperBodyReach(keeper) + extension,
    vertical: Math.min(settings.maximumHeight, settings.standingHeight + active * settings.jumpSpeed), active };
}

function keeperDiveSpeed(reflexes, acceleration) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  return settings.diveSpeed + reflexes * settings.reflexDiveSpeed + acceleration * settings.accelerationDiveSpeed;
}

// Long ground shots allow the keeper to move before contact. Count that
// lateral travel inside the dive allowance, not again as extra reach.
export function simulationShotKeeperReach(simulation, keeper, { time, position }) {
  const reach = simulationKeeperReach(keeper, time);
  if (!usesSharedLongShotReach(simulation, keeper)) return reach;
  const travelled = Math.abs(position.y - keeper.keeper.launchPosition.y);
  const body = keeperBodyReach(keeper);
  const reflexes = effectiveCareerKeeperSkill(keeper, 'reflexes') / MATCH_SIM_DATA.attributes.maximum;
  const acceleration = keeper.attributes.acceleration / MATCH_SIM_DATA.attributes.maximum;
  const remaining = Math.max(0, reach.active * keeperDiveSpeed(reflexes, acceleration) - travelled);
  const extension = Math.min(MATCH_SIM_DATA.goalkeeper.maximumDiveReach, remaining);
  return { ...reach, horizontal: body + extension, movementSpent: travelled };
}

function usesSharedLongShotReach(simulation, keeper) {
  const shot = simulation.ball.shot;
  if (!usesCareerGameplayRules(simulation) || !shot || !keeper.keeper.launchPosition) return false;
  if (keeper.keeper.shotIndex !== shot.eventIndex) return false;
  return isLongOpenPlayShot(shot, simulation.events[shot.eventIndex]);
}

function isLongOpenPlayShot(shot, event) {
  if (shot.penalty || shot.freeKick || event.keeper?.scorpion || event.height != null) return false;
  return event.distance >= MATCH_SIM_DATA.goalkeeper.longOpenPlayReachDistance && ['drive', 'placed'].includes(event.style);
}

export function keeperShotContact(simulation, motion) {
  const shot = simulation.ball.shot;
  if (!shot || shot.saved) return null;
  const team = simulation.teams.find(candidate => candidate.id !== shot.teamId);
  const keeper = team.players.find(player => player.slot === 'GK' && !player.sentOff);
  if (!keeper || keeper.keeper.shotIndex !== shot.eventIndex) return null;
  const previous = keeperSegmentStart(simulation, keeper, motion);
  const dx = motion.after.position.x - motion.before.position.x - keeper.position.x + previous.x;
  if (!dx) return null;
  const fraction = (previous.x - motion.before.position.x) / dx;
  if (fraction < 0 || fraction > 1) return null;
  const time = motion.startTime + fraction * motion.seconds;
  const touching = predictSimulationBall(motion.before, fraction * motion.seconds);
  const position = { x: previous.x + (keeper.position.x - previous.x) * fraction, y: previous.y + (keeper.position.y - previous.y) * fraction };
  const contact = evaluateKeeperContact(simulation, keeper, { touching, time, fraction: clampSimValue(fraction, 0, 1), position });
  const telemetry = simulation.events[shot.eventIndex].keeper;
  const reach = simulationShotKeeperReach(simulation, keeper, { time, position });
  Object.assign(telemetry, { arrival: true, requiredExtension: Math.max(0, Math.abs(touching.position.y - position.y) - keeperBodyReach(keeper)),
    extension: reach.horizontal - keeperBodyReach(keeper),
    availableReach: reach.horizontal, timeToKeeper: time - simulation.events[shot.eventIndex].time });
  return contact;
}

function evaluateKeeperContact(simulation, keeper, geometry) {
  const cue = activeScorpionPlan(simulation, keeper);
  if (cue) return evaluateScorpionContact(cue, keeper, geometry);
  if (keeper.duel.state === 'grounded' && keeper.keeper.mode === 'scorpion') return null;
  return evaluateKeeperReach(simulation, keeper, geometry);
}

function evaluateKeeperReach(simulation, keeper, { touching, time, fraction, position }) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  const reach = time < keeper.keeper.reactionAt ? { horizontal: keeperBodyReach(keeper), vertical: MATCH_SIM_DATA.ball.reachableHeight } : simulationShotKeeperReach(simulation, keeper, { time, position });
  const horizontal = Math.abs(touching.position.y - position.y) / reach.horizontal;
  const vertical = Math.max(0, touching.height - settings.standingHeight) / Math.max(settings.handRadius, reach.vertical - settings.standingHeight);
  const difficulty = Math.hypot(horizontal, vertical);
  if (difficulty > 1 || touching.height > reach.vertical) return null;
  return { kind: 'keeper', player: keeper, fraction: clampSimValue(fraction, 0, 1), touching, time, difficulty, keeperPosition: position, ...(reach.movementSpent == null ? {} : { movementSpent: reach.movementSpent }) };
}

function keeperBodyReach(keeper) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  if (keeper.keeper.launchMode === 'rush') return settings.rushBodyReach + effectiveCareerKeeperSkill(keeper, 'oneOnOne') / MATCH_SIM_DATA.attributes.maximum * settings.oneOnOneReach;
  return keeper.keeper.setSeconds >= settings.setSeconds ? settings.readyBodyReach : settings.bodyReach;
}

function keeperSegmentStart(simulation, keeper, motion) {
  const runtime = simulationRuntime(simulation), index = runtime.players.indexOf(keeper);
  const elapsed = 1 - motion.seconds / MATCH_SIM_DATA.clock.stepSeconds;
  const x = runtime.previousPositions[index * 2], y = runtime.previousPositions[index * 2 + 1];
  return { x: x + (keeper.position.x - x) * elapsed, y: y + (keeper.position.y - y) * elapsed };
}
