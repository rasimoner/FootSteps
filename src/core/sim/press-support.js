import BALANCE from '../../data/balance.json';
import { pointSquaredDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

const settings = BALANCE.careerTeamTactics.pressSupport;

export function planPressureLanes(context, primary, assignRole) {
  const { simulation, team } = context;
  if (!hasSupportWindow(simulation, team)) return;
  const { count, range: usualRange, afterLossRange = usualRange } = settings[team.tactics.press], range = team.phase === 'counterpress' ? afterLossRange : usualRange;
  const ball = simulation.ball.position;
  const firstLane = primary.position.y > ball.y ? -1 : 1;
  for (let index = 0; index < count; index++) {
    const side = index ? -firstLane : firstLane;
    const target = { x: ball.x + team.direction * settings.forward, y: ball.y + side * settings.lateral };
    const outlet = closestLanePlayer(context, { side, target, range });
    assignRole(context, outlet, { role: 'pressLane', target, coveringId: primary.id });
  }
}

function hasSupportWindow(simulation, team) {
  if (!usesCareerGameplayRules(simulation) || team.tactics.press === 'Düşük') return false;
  const ball = simulation.ball;
  if (ball.heldBy != null || (ball.ownerId == null && !ball.carry)) return false;
  const counterpress = team.phase === 'counterpress';
  if (!counterpress && team.tactics.press === 'Normal') return false;
  const minimum = counterpress ? settings.counterpressMinimumProgress : settings.minimumProgress;
  return ball.position.x * team.direction >= minimum;
}

function closestLanePlayer({ available, simulation, manualId }, { side, target, range }) {
  let best, minimum = range ** 2;
  for (const player of available) {
    if (!canCoverLane(player, { simulation, side, manualId })) continue;
    const distance = pointSquaredDistance(player.position, target);
    if (distance < minimum) { best = player; minimum = distance; }
  }
  return best;
}

function canCoverLane(player, { simulation, side, manualId }) {
  return player.line !== 'defence' && player.id !== manualId && player.instruction !== 'stay'
    && !player.duel.tackle && (player.role === 'pressLane' || player.nextDecisionTick <= simulation.tick)
    && (player.position.y - simulation.ball.position.y) * side >= 0;
}
