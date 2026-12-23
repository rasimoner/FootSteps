import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';

const interruptions = new Set(['half', 'end', 'restartPosition', 'kickoff', 'pass']);
const weights = CAREER_SIM_DATA.rating;

// V2 has one live shot at a time. Use its visible events, not the mutable
// on-target flag, which can contain an outcome from a later display frame.
export function careerShotRatingOutcomes(simulation, untilTime) {
  const outcomes = new Map();
  if (!usesCareerGameplayRules(simulation)) return outcomes;
  let active = null;
  for (const [index, event] of simulation.events.entries()) {
    if (event.time > untilTime) continue;
    if (event.type === 'shot') {
      active = beginRatedChance(outcomes, { active, event, index });
      continue;
    }
    if (event.type === 'goal') { active = creditRatedGoal(outcomes, { active, event }); continue; }
    if (!active) continue;
    const outcome = observeShotResult(active, event);
    if (outcome) { outcomes.set(active.index, outcome); active = null; }
  }
  return outcomes;
}

function beginRatedChance(outcomes, { active, event, index }) {
  if (active) outcomes.set(active.index, resolvedWithoutMiss(active));
  if (!((event.evaluationXg ?? event.xg) >= weights.clearChanceXg)) return null;
  outcomes.set(index, 'pending');
  return { index, shooter: event.fromId, saved: false, deflected: false };
}

function creditRatedGoal(outcomes, { active, event }) {
  const index = event.shotId ?? (active && active.shooter === event.fromId ? active.index : null);
  if (outcomes.has(index)) outcomes.set(index, 'goal');
  return active?.index === index ? null : active;
}

function observeShotResult(active, event) {
  if (event.type === 'save' && event.toId === active.shooter) return observeKeeperSave(active, event);
  if (isShotDeflection(active, event)) active.deflected = true;
  if (isFinishedMiss(active, event)) return active.saved ? 'saved' : 'miss';
  if (endsControl(event) || interruptions.has(event.type)) return resolvedWithoutMiss(active);
  return null;
}

function observeKeeperSave(active, event) {
  if (event.success && event.onTarget) active.saved = true;
  return event.kind === 'catch' ? resolvedWithoutMiss(active) : null;
}

function isShotDeflection(active, event) {
  return (event.type === 'post' && event.fromId === active.shooter) || (event.type === 'block' && event.toId === active.shooter);
}

function isFinishedMiss(active, event) {
  return (event.type === 'wide' && event.fromId === active.shooter) || event.type === 'ballOut'
    || (active.deflected && !active.saved && event.type === 'firstTouch' && event.success === true);
}

function endsControl(event) {
  return event.type === 'keeperClaim' || event.type === 'firstTouch' && event.success === true
    || event.type === 'advantage' && event.status === 'recalled';
}

function resolvedWithoutMiss(active) { return active.saved ? 'saved' : 'other'; }
