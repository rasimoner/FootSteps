import ATTACK_DATA from '../../data/match-sim-attack.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';

const { shortBelowMetres, mentality, tempo, passingStyle } = ATTACK_DATA.character;

/* What the coach asked for, as the man on the ball understands it: how much room he wants for a pass, on the grass and in the air, what a metre
   forward and a short ball are worth to him, whether he likes to run with it and how long he looks up. The three instructions add up. */
export const teamCharacter = ({ tactics }, trait) => (mentality[tactics.mentality]?.[trait] ?? 0) + (tempo[tactics.tempo]?.[trait] ?? 0) + (passingStyle[tactics.passingStyle]?.[trait] ?? 0);

export function characterPassPreference(simulation, team) {
  if (!usesCareerGameplayRules(simulation)) return null;
  const forward = teamCharacter(team, 'forwardMetreValue'), short = teamCharacter(team, 'shortMetreCost');
  if (!forward && !short) return null;
  return ({ fromPos, target, distance }) => (target.x - fromPos.x) * team.direction * forward - Math.max(0, shortBelowMetres - distance) * short;
}

export const characterCarryValue = (simulation, team) => (usesCareerGameplayRules(simulation) ? teamCharacter(team, 'carryValue') : 0);
