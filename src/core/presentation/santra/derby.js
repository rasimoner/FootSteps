import SANTRA_DEMO from '../../../data/santra-demo.json';
import { santraScenario } from './pilot.js';
import { relocateTeamsToKickoff } from '../../sim/match-lifecycle.js';
import { createSimulation } from '../../sim/simulation-state.js';
import { controlDerby } from '../../match/team-control.js';
import { commandSimulationTactics } from '../../sim/team-commands.js';

const settings = SANTRA_DEMO.derby;
function tactics(key) {
  const [mentality, press, line, passingStyle, tempo, width] = settings.plans[key];
  return { mentality, press, line, passingStyle, tempo, width };
}

export function createDerby(durationSeconds = SANTRA_DEMO.durationSeconds) {
  const setup = santraScenario();
  setup.teams.forEach((team, index) => {
    team.tactics = tactics(index ? 'rival' : 'balanced');
    const numbers = index ? settings.awayNumbers : SANTRA_DEMO.numbers;
    team.players.forEach((player, i) => { player.number = numbers[i]; });
  });
  const simulation = createSimulation({ ...setup, durationSeconds });
  relocateTeamsToKickoff(simulation);
  const game = controlDerby(simulation);
  game.selectedId = simulation.match.restart.takerId;
  game.waiting = 'kickoff';
  return game;
}

export function setDerbyTactics(game, key) {
  commandSimulationTactics(game.simulation, { teamId: game.team.id, tactics: tactics(key) });
  game.plan = key;
}
