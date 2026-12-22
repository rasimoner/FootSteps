import CAREER_SIM_DATA from '../../../data/match-sim-career.json';
import MATCH_DURATION_DATA from '../../../data/match-duration.json';
import { createCareerSimulation } from '../../match/career-input.js';
import { createLabScenario } from './scenario.js';

export function createCareerLabInput(options) {
  const minutes = options.minutes ?? MATCH_DURATION_DATA.defaultMinutes;
  if (!MATCH_DURATION_DATA.minutes.includes(minutes)) throw new RangeError('Unsupported laboratory match duration.');
  const scenario = createLabScenario(options);
  const [home, away] = scenario.teams;
  return { seed: scenario.seed, userHome: true, durationSeconds: minutes * MATCH_DURATION_DATA.secondsPerMinute,
    user: careerLabTeam(home, options.homeTactics), opponent: careerLabTeam(away, options.awayTactics) };
}

function careerLabTeam(team, tactics) {
  return { formation: team.formation, tactics: { ...team.tactics, ...tactics },
    players: team.players.map(player => ({
      ...player.attributes, id: player.id, number: player.number,
      pos: CAREER_SIM_DATA.slotRoles[player.slot][0],
      lineupPosition: CAREER_SIM_DATA.slotPositions[player.slot],
    })) };
}

export function createCareerLabSimulation(options) {
  return createCareerSimulation(createCareerLabInput(options));
}
