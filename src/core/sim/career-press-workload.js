import BALANCE from '../../data/balance.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';

const profiles = BALANCE.careerPressWorkload;

function isLiveDefensivePress(simulation, team) {
  return simulation.match.phase === 'playing' && !simulation.ball.restart && !simulation.referee.stoppage
    && simulation.ball.teamId !== team.id;
}

export function careerPressMovementProfile(simulation, team) {
  if (!usesCareerGameplayRules(simulation) || !isLiveDefensivePress(simulation, team) || team.tactics.press === 'Normal') return null;
  return profiles[team.tactics.press] ?? null;
}

export function careerPressMovementScale(profile, player) {
  if (!profile || player.slot === 'GK') return 1;
  if (player.role === 'press' || player.role === 'pressLane') return profile.direct;
  if (player.role === 'cover' || player.role === 'mark') return profile.support;
  return 1;
}
