import SKILL_DATA from '../../data/match-sim-skills.json';

export function simulationCarrySkillData(kind) { return SKILL_DATA.ground[kind] ?? SKILL_DATA.air?.[kind]; }

// The move for which he stands still or walks: it has the ball, and his feet, for itself.
export const standingSkill = carry => carry?.skill && !carry.skill.onTheRun ? carry.skill : null;

// A move done on the run has a course of its own.
export const carrySkillPattern = ({ kind, onTheRun }) => onTheRun ? SKILL_DATA.running.moves[kind] : simulationCarrySkillData(kind);
