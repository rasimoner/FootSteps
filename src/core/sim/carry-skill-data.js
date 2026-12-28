import SKILL_DATA from '../../data/match-sim-skills.json';

export function simulationCarrySkillData(kind) { return SKILL_DATA.ground[kind] ?? SKILL_DATA.air?.[kind]; }

// A move done on the run has a course of its own.
export const carrySkillPattern = ({ kind, onTheRun }) => onTheRun ? SKILL_DATA.running.moves[kind] : simulationCarrySkillData(kind);
