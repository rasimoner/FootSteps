import MATCH_SIM_DATA from '../../data/match-sim.json';
import { fitTeamTarget } from './team-shape.js';

export function individualTactic(player) {
  return MATCH_SIM_DATA.instructions[player.instruction ?? 'balanced'];
}

function targetOffset(plan, tactic, attacking) {
  const { target, player, team, ball } = plan;
  const forward = (tactic.forward ?? 0) + (attacking ? tactic.attackForward ?? 0 : 0);
  const side = Math.sign(player.anchor.y || player.position.y || 1);
  return { x: target.x + forward * team.direction, y: target.y * (tactic.centerFactor ?? 1) + side * (tactic.widthOffset ?? 0) + (ball.y - target.y) * (tactic.ballSidePull ?? 0) };
}

export function instructedOffBallTarget(plan, target, attacking) {
  const tactic = individualTactic(plan.player);
  if (!tactic || tactic === MATCH_SIM_DATA.instructions.balanced) return target;
  if (!hasTargetInstruction(tactic, attacking)) return target;
  const adjusted = targetOffset({ ...plan, target }, tactic, attacking);
  if (!attacking && tactic.defensiveBallPull) {
    adjusted.x += (plan.ball.x - adjusted.x) * tactic.defensiveBallPull;
    adjusted.y += (plan.ball.y - adjusted.y) * tactic.defensiveBallPull;
  }
  return fitTeamTarget(adjusted, plan.shape);
}

function hasTargetInstruction(tactic, attacking) {
  return Boolean(tactic.forward || tactic.centerFactor || tactic.widthOffset || tactic.ballSidePull ||
    (attacking ? tactic.attackForward : tactic.defensiveBallPull));
}

export function instructedPassBonus(passer, progress) {
  return passer.instruction === 'riskPass' ? Math.max(0, progress) * MATCH_SIM_DATA.instructions.riskPass.progressWeight : 0;
}

export function instructedPassPreference(player, option) {
  return option && player.instruction === 'riskPass' ? MATCH_SIM_DATA.instructions.riskPass.passPreference : 0;
}
