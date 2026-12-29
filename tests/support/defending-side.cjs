const { strikeFixture } = require('./strike.cjs');

const HALF = require('../../src/data/match-sim.json').pitch.length / 2;

/* A career match in open play in which one team defends its goal: `side` is the defending team, 0 the user's and 1 the opponent, and
   every place is given in metres from the goal it defends. Both teams stand where the ball wants them; nobody has a job yet. */
function defendingSide({ side = 1, ball, tactics = {}, seconds = 0, api: game }) {
  const fixture = strikeFixture({ side: 1 - side, api: game }), { api, simulation, carrier } = fixture, team = simulation.teams[side], rivals = simulation.teams[1 - side];
  const at = (metres, y) => ({ x: (metres - HALF) * team.direction, y }), metresOf = ({ x }) => HALF + x * team.direction;
  const place = (player, spot, velocity = { x: 0, y: 0 }) => Object.assign(player, { position: { ...spot }, target: { ...spot }, velocity: { ...velocity } });
  Object.assign(team.tactics, tactics);
  simulation.liveBall = true;
  place(carrier, at(...ball));
  Object.assign(carrier, { heading: team.direction > 0 ? Math.PI : 0 });
  api.placeSimulationBall(simulation, { teamId: rivals.id, ownerId: carrier.id, position: { ...carrier.position } });
  team.phase = 'defending';
  const shape = api.simTeamShape(simulation, team);
  for (const player of team.players) place(player, player.slot === 'GK' ? at(4, 0) : api.simAnchorPosition(team, player, shape));
  for (const [index, player] of rivals.players.entries()) if (player !== carrier) place(player, at(70, -28 + index * 5));
  const by = slot => team.players.find(player => player.slot === slot), rival = slot => rivals.players.find(player => player.slot === slot);
  const decide = manualId => { for (const player of team.players) player.nextDecisionTick = simulation.tick; api.updateOffBallDecisions(simulation, team, manualId); };
  const play = steps => { simulation.automaticPasses = false; for (let step = 0; step < steps; step++) api.stepSimulation(simulation); };
  const roles = role => team.players.filter(player => player.role === role);
  return { ...fixture, team, rivals, at, metresOf, place, by, rival, decide, play, roles, seconds };
}

module.exports = { defendingSide };
