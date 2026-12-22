import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointDistance } from './geometry.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { individualTactic } from './individual-tactics.js';

export function careerCarryPreference(simulation, owner, option) {
  const preference = individualTactic(owner)?.carryPreference ?? 0;
  if (!preference || !usesCareerGameplayRules(simulation)) return 0;
  // Encouragement cannot make an obstructed route look safer than it is.
  return preference > 0 && option.safeSeconds <= 0 ? 0 : preference;
}

export function careerIndividualPressRanking(simulation, team, { candidates, manualId }) {
  if (!canUseIndividualPress(simulation) || !candidates.some(player => hasPressOrder(player, manualId))) return null;
  const ball = simulation.ball.position, range = team.pressTriggerDistance;
  const ranked = candidates.map(player => pressCandidate(player, { ball, range, manualId })).filter(candidate => candidate.eligible);
  if (!ranked.some(candidate => candidate.preference > 0)) return null;
  ranked.sort((left, right) => left.score - right.score);
  return ranked.map(candidate => candidate.player);
}

function canUseIndividualPress(simulation) {
  return usesCareerGameplayRules(simulation) && simulation.match.phase === 'playing' && !simulation.ball.restart
    && !simulation.referee.stoppage && simulation.ball.heldBy == null
    && (simulation.ball.ownerId != null || simulation.ball.carry != null);
}

function hasPressOrder(player, manualId) {
  return player.id !== manualId && Boolean(individualTactic(player)?.pressPriority);
}

function pressCandidate(player, { ball, range, manualId }) {
  const distance = pointDistance(player.position, ball);
  const profile = hasPressOrder(player, manualId) ? individualTactic(player) : null;
  // Defenders may step up close to the ball, but an instruction must not
  // widen their chasing radius or pull the back line into distant pressure.
  const defender = player.line === 'defence';
  const preference = defender && distance > MATCH_SIM_DATA.roles.individualDefenderPressDistance ? 0 : profile?.pressPriority ?? 0;
  const extension = defender ? 0 : profile?.pressRangeBonus ?? 0;
  return { player, preference, eligible: distance <= range + extension, score: distance - preference };
}
