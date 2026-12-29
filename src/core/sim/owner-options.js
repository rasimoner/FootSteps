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
import { evaluateSimulationDribble } from './dribble-evaluation.js';

export function evaluateSimulationOwnerOptions(simulation, owner) {
  const weights = MATCH_SIM_DATA.ownerDecision;
  const team = simulation.teams.find(candidate => candidate.id === owner.teamId);
  const tempo = weights.tempos[team.tactics.tempo ?? weights.defaultTempo];
  const pressure = simulationOwnerPressure(simulation, owner);
  const scan = scanSimulationOwnerPasses(simulation, owner);
  const options = scan.options, flow = usesNaturalMatchClock(simulation) ? BALANCE.shortMatchFlow : null;
  const waiting = Math.min(weights.passWaitCap, (simulation.tick - simulation.ball.ownerSinceTick) * MATCH_SIM_DATA.clock.stepSeconds);
  const pass = planOwnerOutlet(simulation, { options, owner, pressure, waiting, tempo, team, flow });
  retainSimulationOwnerOutlet(simulation, pass);
  const dribble = evaluateSimulationDribble(simulation, owner);
  dribble.score += weights.styleCarry[team.tactics.passingStyle ?? MATCH_SIM_DATA.passing.defaultStyle] - pressure * weights.dribblePressureCost + careerCarryPreference(simulation, owner, dribble);
  const skill = (effectiveCareerSkill(owner, 'strength') + effectiveCareerSkill(owner, 'composure')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  const shield = { score: weights.shieldBase + pressure * weights.shieldPressureWeight + skill * weights.shieldSkillWeight - shieldingWaitCost(simulation) - shieldingNearGoalCost(simulation, { owner, team }) + (MATCH_SIM_DATA.instructions[owner.instruction]?.shieldBonus ?? 0) };
  const perception = (effectiveCareerSkill(owner, 'vision') + effectiveCareerSkill(owner, 'composure')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  const shot = evaluateSimulationShot(simulation, owner);
  shot.score *= MATCH_SIM_DATA.instructions[owner.instruction]?.shotScoreScale ?? 1;
  const passScore = (pass ? pass.decisionScore - (1 - perception) * weights.perceptionErrorCost : -Infinity) + simulationPassChanceValue(simulation, pass, shot) + instructedPassPreference(owner, pass);
  const choice = { pass: passScore, dribble: dribble.score, shield: shield.score, shot: shot.score };
  const selected = Object.keys(choice).reduce((best, key) => choice[key] > choice[best] ? key : best);
  return { selected, shot, pass: { score: passScore, option: pass }, dribble, shield, pressure, passOptions: scan.visibleOptions };
}

function planOwnerOutlet(simulation, { options, owner, ...outlet }) {
  const rankedOutlet = { ...outlet, tacticalPreference: careerOutletPreference(simulation, outlet.team, owner) };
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
