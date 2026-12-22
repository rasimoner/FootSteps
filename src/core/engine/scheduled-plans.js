import { M, S } from '../state.js';

export const SCHEDULED_DELAY_MINUTES = 5;

const promptedPlans = new WeakMap();

export function dueMatchPlan() {
  if (!M || M.finished) return null;
  return S?.scheduled?.filter(plan => !plan.done && M.min >= plan.min)
    .sort((first, second) => first.min - second.min)[0] ?? null;
}

export function shouldPauseForScheduledPlan() {
  if (!M || M.pause || M.skipExperimental) return false;
  const plan = dueMatchPlan();
  if (!plan) return false;
  const previous = promptedPlans.get(plan);
  if (previous?.match === M && previous.minute === plan.min) return false;
  promptedPlans.set(plan, { match: M, minute: plan.min });
  return true;
}

export function normalizePlanText(text) {
  return text.trim().toLocaleLowerCase('tr').replace(/[.!]+$/u, '').replace(/\s+/gu, ' ');
}

const plannedTactics = new Map([
  ['presi artır', ['press', 'Yüksek']], ['presi yükselt', ['press', 'Yüksek']],
  ['presi azalt', ['press', 'Düşük']], ['presi düşür', ['press', 'Düşük']],
  ['temkinli oyna', ['mentality', 'Temkinli']], ['daha cesur oyna', ['mentality', 'Cesur']],
  ['tempoyu artır', ['tempo', 'Yüksek']], ['tempoyu düşür', ['tempo', 'Düşük']],
]);

export function scheduledTeamTactic(text) {
  return plannedTactics.get(normalizePlanText(text));
}

export function scheduledSubstitution(text) {
  const names = /^(.+) girsin(?:\s*\/\s*(.+) çıksın)?$/u.exec(normalizePlanText(text));
  return names && { incoming: names[1], outgoing: names[2] };
}
