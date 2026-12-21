import CAREER_SIM_DATA from '../../data/match-sim-career.json';
import { commandSimulationTactics } from './team-commands.js';

const { opponentCoach, defaultTactics, secondsPerMinute } = CAREER_SIM_DATA;

export function updateOpponentCoach(simulation) {
  const team = simulation.teams.find(candidate => candidate.coachStyle);
  if (!team) return;
  const rival = simulation.teams.find(candidate => candidate.id !== team.id);
  const goalDifference = simulation.match.score[team.id] - simulation.match.score[rival.id];
  const minutes = simulation.matchTime / secondsPerMinute;
  const base = opponentCoach.styles[team.coachStyle] ?? defaultTactics;
  const press = matchPress(base, goalDifference, minutes);
  const mentality = matchMentality(base, goalDifference, minutes);
  if (team.tactics.press !== press || team.tactics.mentality !== mentality) {
    commandSimulationTactics(simulation, { teamId: team.id, tactics: { press, mentality } });
  }
}

function matchPress(base, difference, minutes) {
  if (difference < 0 && minutes >= opponentCoach.trailingPressMinute) return 'Yüksek';
  if (difference > 0 && minutes >= opponentCoach.leadingPressMinute) return 'Düşük';
  return base.press ?? defaultTactics.press;
}

function matchMentality(base, difference, minutes) {
  if (minutes >= opponentCoach.riskMinute && difference !== 0) return difference < 0 ? 'Cesur' : 'Temkinli';
  return base.mentality ?? defaultTactics.mentality;
}
