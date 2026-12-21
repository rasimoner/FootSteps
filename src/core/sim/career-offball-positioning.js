import { careerOffBallSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { attackingOffsideLine } from './offside-line.js';
import { fitTeamTarget } from './team-shape.js';
import { pointDistance } from './geometry.js';

function carrierId(ball) { return ball.ownerId ?? ball.carry?.playerId; }

function disciplinedTarget(player, target, context) {
  const settings = MATCH_SIM_DATA.careerPositioning;
  const skill = careerOffBallSkill(player) / MATCH_SIM_DATA.attributes.maximum;
  const allowance = settings.poorTimingAllowance * (1-skill) - settings.offsideBuffer;
  const progress = Math.min(target.x * context.team.direction, Math.max(0, context.threshold + allowance));
  return { x: progress * context.team.direction, y: target.y };
}

function laneScore(point, context, nominal) {
  const cfg = MATCH_SIM_DATA.careerPositioning;
  let distance = cfg.spaceCap;
  for (const opponent of context.rival.players) {
    if (!opponent.sentOff) distance = Math.min(distance, pointDistance(point, opponent.position));
  }
  return distance - Math.abs(point.y - nominal.y) * cfg.laneDeviationCost;
}

function openDepthLane(target, context) {
  const settings = MATCH_SIM_DATA.careerPositioning;
  const nominal = target;
  let best = target, score = laneScore(target, context, nominal);
  for (const offset of [-settings.laneOffset, settings.laneOffset]) {
    const candidate = { x: target.x, y: fitTeamTarget({ x: target.x, y: target.y + offset }, context.shape).y };
    const value = laneScore(candidate, context, nominal);
    if (value > score + settings.laneImprovement) { best = candidate; score = value; }
  }
  return best;
}

export function planCareerOffBallPositioning(context) {
  const { simulation, team, plan } = context;
  const carrier = carrierId(simulation.ball);
  if (!usesCareerGameplayRules(simulation) || simulation.ball.teamId !== team.id || carrier == null) return;
  const { threshold } = attackingOffsideLine(simulation, team);
  const rival = simulation.teams.find(candidate => candidate.id !== team.id);
  const positioning = { ...context, threshold, rival };
  for (const player of team.players) {
    if (player.slot === 'GK' || player.id === carrier || player.sentOff) continue;
    const instruction = plan.get(player.id);
    const disciplined = disciplinedTarget(player, instruction.target, positioning);
    instruction.target = instruction.role === 'depth' ? openDepthLane(disciplined, positioning) : disciplined;
  }
}
