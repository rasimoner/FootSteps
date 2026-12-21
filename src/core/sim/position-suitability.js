import BALANCE from '../../data/balance.json';
import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { positionPenalty } from '../match/lineup-geometry.js';

const weights = BALANCE.engine.misfitWeight;
const skills = [...new Set(Object.values(weights).flatMap(group => Object.keys(group)))];

export function createPositionProfile(naturalPosition, attributes, keeper) {
  if (typeof naturalPosition !== 'string' || !naturalPosition) return null;
  return { naturalPosition, skills: Object.fromEntries(skills.filter(key => Number.isFinite(attributes[key])).map(key => [key, attributes[key]])),
    keeper: { ...keeper } };
}

export function applyPositionSuitability(player) {
  const profile = player.positionProfile;
  if (!profile) return;
  const role = CAREER_SIM_DATA.slotRoles[player.slot][0];
  const suitability = positionPenalty({ pos: profile.naturalPosition }, role);
  player.positionSuitability = suitability;
  const roleWeights = weights[skillGroup(role)];
  for (const [key,value] of Object.entries(profile.skills)) {
    player.attributes[key] = Math.max(MATCH_SIM_DATA.attributes.minimum, value * (1 - (roleWeights[key] ?? 0) * (1 - suitability)));
  }
  const keeperFactor = role === 'GK' && suitability < 1 ? BALANCE.engine.emergencyKeeperFactor : 1;
  player.attributes.gk = Object.fromEntries(Object.entries(profile.keeper).map(([key,value]) => [key, value * keeperFactor]));
  player.carrySpeedRatio = simulationCarrySpeedRatio(player.attributes);
}

function skillGroup(role) {
  if (role === 'GK') return 'gk';
  if (['CB','LB','RB'].includes(role)) return 'def';
  if (['LW','RW','ST'].includes(role)) return 'att';
  return 'mid';
}

export function simulationCarrySpeedRatio(attributes) {
  const skill = ((attributes.dribbling ?? MATCH_SIM_DATA.ball.defaultAttribute) + (attributes.technique ?? MATCH_SIM_DATA.ball.defaultAttribute)) / (2 * MATCH_SIM_DATA.attributes.maximum);
  return MATCH_SIM_DATA.dribbling.minimumSpeedRatio + skill * MATCH_SIM_DATA.dribbling.skillSpeedRatio;
}
