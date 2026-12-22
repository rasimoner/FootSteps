import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';

const settings = CAREER_SIM_DATA.statistics;
const projection = new WeakMap();

export function isProgressiveCareerPass(event) {
  return event.type === 'pass' && event.success === true && event.direction != null && !!event.actualToPos
    && (event.actualToPos.x - event.fromPos.x) * event.direction >= settings.progressivePassMinimum;
}

export function careerKeyPassActor(event, events) {
  if (event.type === 'shot') return event.assistId ?? null;
  // Earlier saved shots did not carry their assist candidate. A confirmed goal can still credit it.
  if (event.type === 'goal' && !Object.hasOwn(events[event.shotId] ?? {}, 'assistId')) return event.assistId ?? null;
  return null;
}

export function isCareerPenaltyAward(event) {
  return event.type === 'restartPosition' && event.kind === 'penalty';
}

export function careerPenaltyAwards(match) {
  return projection.get(match)?.penalties ?? [0, 0];
}

export function projectCareerEventStatistics(match, untilTime) {
  if (!usesCareerGameplayRules(match.simulation)) return;
  const cursor = match.simulationCursor, pending = match.simulationPendingPasses?.length ?? 0;
  const prior = projection.get(match);
  if (prior?.cursor === cursor && prior.pending === pending) return;
  const totals = { penalties: [0, 0], corners: [0, 0], crosses: [0, 0], offsides: [0, 0], offBallRuns: [0, 0], keyPasses: [0, 0], progressivePasses: [0, 0] };
  const events = match.simulation.events;
  for (let index = 0; index < cursor; index++) countCareerEvent(totals, events[index], { events, match, untilTime });
  // Penalty counts are derived from the saved motor events, never stored a second time.
  const { penalties, ...visibleStats } = totals;
  Object.assign(match.stats, visibleStats);
  projection.set(match, { cursor, pending, penalties });
}

function countCareerEvent(totals, event, { events, match, untilTime }) {
  if (event.time > untilTime || !['user', 'opponent'].includes(event.teamId)) return;
  const side = Number((event.teamId === 'user') !== match.userHome);
  const key = { cross: 'crosses', offside: 'offsides', offBallRun: 'offBallRuns' }[event.type];
  if (key) totals[key][side]++;
  if (event.type === 'restartPosition' && event.kind === 'corner') totals.corners[side]++;
  if (isCareerPenaltyAward(event)) totals.penalties[side]++;
  countCareerPassMetrics(totals, event, { events, side, untilTime });
}

function countCareerPassMetrics(totals, event, { events, side, untilTime }) {
  if (careerKeyPassActor(event, events) != null) totals.keyPasses[side]++;
  if (event.resolvedAt <= untilTime && isProgressiveCareerPass(event)) totals.progressivePasses[side]++;
}
