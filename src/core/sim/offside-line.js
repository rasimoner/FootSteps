import MATCH_SIM_DATA from '../../data/match-sim.json';

export function attackingOffsideLine(simulation, team) {
  const rival = simulation.teams.find(candidate => candidate.id !== team.id);
  const defenders = rival.players.filter(player => !player.sentOff);
  const line = defenders.map(player => player.position.x * team.direction).sort((a,b)=>b-a)[1] ?? MATCH_SIM_DATA.pitch.length / 2;
  return { line, threshold: Math.max(0, line, simulation.ball.position.x * team.direction) };
}

export function standsOffside(simulation, player) {
  const team = simulation.teams.find(({ id }) => id === player.teamId);
  return player.position.x * team.direction > attackingOffsideLine(simulation, team).threshold;
}
