import SKILL_DATA from '../../data/match-sim-skills.json';
import { simulationNutmegFeet } from './nutmeg-geometry.js';
import { pointDistance } from './geometry.js';
import { movesFor } from '../players/move-eligibility.js';
import { usesNaturalMatchClock } from './simulation-clock.js';

export function canPrepareFlairNutmeg(simulation, owner, defender) {
  if (!usesNaturalMatchClock(simulation) || !simulationNutmegFeet(defender)) return false;
  const rating = movesFor(name => owner.attributes[name] ?? 0, owner.slot);
  if (!rating.moves.includes('flairnutmeg') || pointDistance(owner.position, defender.position) < SKILL_DATA.flairNutmeg.minimumDistance) return false;
  if (Math.hypot(owner.velocity.x, owner.velocity.y) > SKILL_DATA.flairNutmeg.maximumTurnSpeed) return false;
  const angle = Math.atan2(defender.position.y - owner.position.y, defender.position.x - owner.position.x);
  return Math.cos(angle - owner.heading) > -SKILL_DATA.flairNutmeg.maximumFacingCosine;
}

export function flairNutmegContactAngle(ball, owner, { skill, defender }) {
  const settings = SKILL_DATA.flairNutmeg;
  if (!defender || !simulationNutmegFeet(defender)) return null;
  const facing = Math.cos(owner.heading - skill.heading);
  const x = ball.position.x - owner.position.x, y = ball.position.y - owner.position.y;
  const behind = -(x * Math.cos(owner.heading) + y * Math.sin(owner.heading));
  const lateral = Math.abs(-x * Math.sin(owner.heading) + y * Math.cos(owner.heading));
  if (facing > settings.maximumFacingCosine || behind < settings.minimumBallBehind || behind > settings.maximumBallBehind || lateral > settings.maximumBallLateral) return null;
  return Math.atan2(defender.position.y - ball.position.y, defender.position.x - ball.position.x);
}

export function flairNutmegRoute(defender, skill) {
  const settings = SKILL_DATA.flairNutmeg;
  const forward = { x: Math.cos(skill.heading), y: Math.sin(skill.heading) };
  const side = { x: -forward.y * skill.side, y: forward.x * skill.side };
  return { x: defender.position.x + forward.x * settings.routeForward + side.x * settings.routeSide,
    y: defender.position.y + forward.y * settings.routeForward + side.y * settings.routeSide };
}
