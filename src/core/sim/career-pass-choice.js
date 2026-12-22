import BALANCE from '../../data/balance.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationGoalProgress } from './attacking-space.js';

const settings = BALANCE.careerPassChoices;
const breaksChain = new Set(['ballOut', 'goal', 'offside', 'shot', 'restartPosition', 'kickoff']);

export function chooseCareerPassOutlet(simulation, context) {
  const { best, team, owner, pressure, findAlternative } = context;
  if (!best || !mayChooseAlternative(simulation, pressure)) return best;
  const retreat = attackingThirdRetreat(team, best);
  if (!retreat && !repeatsStalledPair(simulation, { team, owner, best })) return best;
  const alternative = findAlternative(option => comparableOutlet(option, { team, best, retreat }));
  if (alternative || !retreat) return alternative ?? best;
  return findAlternative(option => shorterSafeReset(option, { team, best })) ?? best;
}

function mayChooseAlternative(simulation, pressure) {
  return usesCareerGameplayRules(simulation) && !simulation.passing.requested && !simulation.ball.restart
    && simulation.match.phase === 'playing' && pressure <= settings.maximumPressure;
}

function attackingThirdRetreat(team, { fromPos, target }) {
  return fromPos.x * team.direction >= MATCH_SIM_DATA.pitch.length / 6
    && (fromPos.x - target.x) * team.direction >= settings.retreatDistance;
}

function repeatsStalledPair(simulation, { team, owner, best }) {
  const assist = simulation.ball.assist;
  if (assist?.fromId !== best.toId || assist?.toId !== owner.id || assist.teamId !== team.id
    || simulationGoalProgress(team, best.fromPos, best.target) >= settings.forwardReturnDistance) return false;
  const [latest, earlier] = recentPassPair(simulation, team);
  return connects(latest, best.toId, owner.id) && connects(earlier, owner.id, best.toId);
}

function connects(pass, fromId, toId) {
  return pass?.fromId === fromId && pass.actualToId === toId;
}

function recentPassPair(simulation, team) {
  const boundary = Math.max(team.ownershipChangedTick, simulation.match.phaseSinceTick,
    simulation.tick - settings.exchangeSeconds / MATCH_SIM_DATA.clock.stepSeconds);
  const passes = [];
  for (let index = simulation.events.length - 1; index >= 0; index--) {
    const event = simulation.events[index];
    if (event.tick < boundary || breaksChain.has(event.type)) break;
    if (event.type !== 'pass') continue;
    if (!event.success || event.teamId !== team.id || event.restartKind) break;
    passes.push(event);
    if (passes.length === 2) break;
  }
  return passes;
}

function comparableOutlet(option, { team, best, retreat }) {
  if (option.toId === best.toId || !comparableSafetyAndScore(best, option)) return false;
  const progress = simulationGoalProgress(team, option.fromPos, option.target);
  return retreat ? progress >= settings.forwardOutletDistance : progress >= settings.minimumAlternativeProgress;
}

function shorterSafeReset(option, { team, best }) {
  if (option.distance >= best.distance || !comparableSafetyAndScore(best, option)) return false;
  const improvement = (option.target.x - best.target.x) * team.direction;
  return improvement >= settings.shorterResetImprovement;
}

function comparableSafetyAndScore(best, option) {
  return best.decisionScore - option.decisionScore <= settings.maximumScoreGap
    && option.space >= settings.minimumReceivingSpace && comparableRouteMargin(best, option);
}

function comparableRouteMargin(best, option) {
  const margin = Math.min(best.minimumMargin, settings.safetyMarginCap);
  return Math.min(option.minimumMargin, settings.safetyMarginCap) >= margin - settings.maximumSafetyLoss;
}
