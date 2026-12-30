import { careerCarryPreference } from './career-individual-decisions.js';
import { effectiveCareerSkill } from './career-attributes.js';
import { simulationPassChanceValue } from './shot-pass-value.js';
import { evaluateSimulationShot } from './shot-evaluation.js';
import { instructedPassPreference } from './individual-tactics.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALANCE from '../../data/balance.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { usesNaturalMatchClock } from './simulation-clock.js';
import { simulationGoalProgress } from './attacking-space.js';
import { simulationOwnerPressure } from './pass-evaluation.js';
import { scanSimulationOwnerPasses, retainSimulationOwnerOutlet } from './owner-pass-scan.js';
import { careerOutletPreference } from './career-outlet-preference.js';
import { chooseCareerPassOutlet } from './career-pass-choice.js';
import { planKeeperDuel } from './keeper-duel.js';
import { chooseWithChance } from './chance-choice.js';
import { breakCarryValue } from './fast-break.js';
import { holdingWeights } from './holder-choice.js';
import { characterCarryValue } from './team-character.js';
import { evaluateSimulationDribble } from './dribble-evaluation.js';

export function evaluateSimulationOwnerOptions(simulation, owner) {
  const team = simulation.teams.find(candidate => candidate.id === owner.teamId);
  const pressure = simulationOwnerPressure(simulation, owner), holding = holdingWeights(simulation, owner, pressure);
  const { options, visibleOptions } = scanSimulationOwnerPasses(simulation, owner);
  const pass = planOwnerOutlet(simulation, { options, owner, pressure, team });
  retainSimulationOwnerOutlet(simulation, pass);
  const dribble = carryOf(simulation, owner, { team, holding }), shot = evaluateSimulationShot(simulation, owner);
  const shield = { score: shieldScore(simulation, { owner, team, holding }) };
  shot.score *= MATCH_SIM_DATA.instructions[owner.instruction]?.shotScoreScale ?? 1;
  const passScore = ownerPassScore(simulation, owner, { pass, shot }), scores = { pass: passScore, dribble: dribble.score, shield: shield.score, shot: shot.score };
  const { selected, ...plan } = withPlanBeforeGoal(simulation, owner, { scores, shot, dribble, options });
  return { selected, shot, pass: { score: passScore, option: plan.pass ?? pass }, dribble: { ...dribble, target: plan.target ?? dribble.target }, shield, pressure, passOptions: visibleOptions };
}

// With the goal in sight he does not simply do what scores highest.
function withPlanBeforeGoal(simulation, owner, { scores, shot, dribble, options }) {
  const plan = planKeeperDuel(simulation, owner) ?? chooseWithChance(simulation, owner, { shot, dribble, passes: options });
  return { ...plan, selected: plan?.selected ?? highestOf(plan?.isTooPoor ? { ...scores, shot: -Infinity } : scores) };
}

function carryOf(simulation, owner, { team, holding }) {
  const dribble = evaluateSimulationDribble(simulation, owner), style = team.tactics.passingStyle ?? MATCH_SIM_DATA.passing.defaultStyle;
  dribble.score += MATCH_SIM_DATA.ownerDecision.styleCarry[style] - holding.dribbleCost(dribble) + careerCarryPreference(simulation, owner, dribble) + breakCarryValue(simulation, team, dribble) + characterCarryValue(simulation, team);
  return dribble;
}

const highestOf = scores => Object.keys(scores).reduce((best, key) => scores[key] > scores[best] ? key : best);

function ownerPassScore(simulation, owner, { pass, shot }) {
  const perception = (effectiveCareerSkill(owner, 'vision') + effectiveCareerSkill(owner, 'composure')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  const seen = pass ? pass.decisionScore - (1 - perception) * MATCH_SIM_DATA.ownerDecision.perceptionErrorCost : -Infinity;
  return seen + simulationPassChanceValue(simulation, pass, shot) + instructedPassPreference(owner, pass);
}

function shieldScore(simulation, { owner, team, holding }) {
  const weights = MATCH_SIM_DATA.ownerDecision, skill = (effectiveCareerSkill(owner, 'strength') + effectiveCareerSkill(owner, 'composure')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  return weights.shieldBase + holding.shieldValue + skill * weights.shieldSkillWeight - shieldingWaitCost(simulation) - shieldingNearGoalCost(simulation, { owner, team }) + (MATCH_SIM_DATA.instructions[owner.instruction]?.shieldBonus ?? 0);
}

function planOwnerOutlet(simulation, { options, owner, ...outlet }) {
  const { passWaitCap, tempos, defaultTempo } = MATCH_SIM_DATA.ownerDecision, waiting = Math.min(passWaitCap, (simulation.tick - simulation.ball.ownerSinceTick) * MATCH_SIM_DATA.clock.stepSeconds);
  const rankedOutlet = { ...outlet, waiting, tempo: tempos[outlet.team.tactics.tempo ?? defaultTempo], flow: usesNaturalMatchClock(simulation) ? BALANCE.shortMatchFlow : null, tacticalPreference: careerOutletPreference(simulation, outlet.team, owner) };
  const best = bestOwnerOutlet(options, rankedOutlet);
  return chooseCareerPassOutlet(simulation, { team: outlet.team, owner, pressure: outlet.pressure, best,
    findAlternative: accepts => bestOwnerOutlet(options, rankedOutlet, accepts) });
}

function bestOwnerOutlet(options, { pressure, waiting, tempo, team, flow, tacticalPreference }, accepts) {
  const weights = MATCH_SIM_DATA.ownerDecision;
  let best = null;
  for (const option of options) {
    if (!option.visible || !option.reachable || !option.safe) continue;
    const progressValue = flow ? simulationGoalProgress(team, option.fromPos, option.target) * flow.passProgressWeight : 0;
    const decisionScore = weights.passBase + option.score * weights.passScoreWeight + pressure * weights.passPressureWeight
      + waiting * weights.passWaitWeight * tempo - Math.abs(option.distance - weights.preferredDistance) * weights.passDistanceCost + progressValue + careerOutletValue(tacticalPreference, option);
    if (best && decisionScore <= best.decisionScore) continue;
    const ranked = { ...option, decisionScore };
    if (!accepts || accepts(ranked)) best = ranked;
  }
  return best;
}

function careerOutletValue(preference, option) {
  return preference?.(option) ?? 0;
}

// Before the goal he looks for a shot, a pass or a way past his man before he turns his back on it.
function shieldingNearGoalCost(simulation, { owner: { position }, team }) {
  if (!usesCareerGameplayRules(simulation)) return 0;
  const { metres, cost } = MATCH_SIM_DATA.ownerDecision.shieldNearGoal, away = Math.hypot(team.direction * MATCH_SIM_DATA.pitch.length / 2 - position.x, position.y);
  return cost * Math.max(0, 1 - away / metres);
}

function shieldingWaitCost(simulation) {
  const retained = simulation.clock.pauseHalfPreparation && simulation.ownerDecision.shieldSinceTick >= simulation.ball.ownerSinceTick;
  if (simulation.ownerDecision.selected !== 'shield' && !retained) return 0;
  const seconds = (simulation.tick - simulation.ownerDecision.shieldSinceTick) * MATCH_SIM_DATA.clock.stepSeconds;
  return Math.max(0, seconds - MATCH_SIM_DATA.ownerDecision.shieldSupportSeconds) * MATCH_SIM_DATA.ownerDecision.shieldWaitCost;
}
