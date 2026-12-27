const { loadGame } = require('./game.cjs');

function bicycleCareer(direction = 1, leadSeconds = 0) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch()');
  const api = game.api, match = api.M, simulation = match.simulation, controller = api.careerControl(match);
  const attack = controller.team, defense = simulation.teams.find(team => team !== attack);
  attack.direction = direction; defense.direction = -direction;
  simulation.match.phase = 'playing';
  parkBicyclePlayers(simulation, direction);
  const player = attack.players.find(candidate => candidate.slot === 'ST');
  player.position = { x: 42 * direction, y: 1 };
  player.target = { ...player.position };
  player.heading = direction > 0 ? Math.PI : 0;
  Object.assign(player.attributes, { technique: 95, finishing: 95, dribbling: 95 });
  deliverIncomingCross({ api, simulation, attack }, { player, direction });
  if (leadSeconds) rewindIncomingCross(api, simulation.ball, leadSeconds);
  api.refreshPlaybackFrame(match.simulationPlayback, simulation);
  match.simulationDisplayFrame = match.simulationPlayback.frame;
  api.pauseLive();
  api.save();
  return { game, simulation, player, controller, save: game.storage.get('msv4') };
}

// The same cross so much earlier: it comes by where it is now, without inventing a contact/shot outcome.
function rewindIncomingCross(api, ball, seconds) {
  const { gravity } = require('../../src/data/match-sim.json').ball, now = { position: { ...ball.position }, height: ball.height };
  const from = { position: { x: ball.position.x - ball.velocity.x * seconds, y: ball.position.y }, height: ball.height - ball.verticalVelocity * seconds - gravity * seconds ** 2 / 2 };
  Object.assign(ball, api.launchToArriveIn(from, now, { seconds, contact: { right: 0, above: 0 } }));
}

function parkBicyclePlayers(simulation, direction) {
  for (const [side, team] of simulation.teams.entries()) for (const [index, player] of team.players.entries()) {
    player.position = player.slot === 'GK' ? { x: (side ? 48 : -48) * direction, y: 0 }
      : { x: (-34 + index % 3 * 4 + side * 2) * direction, y: -24 + Math.floor(index / 3) * 8 };
    player.target = { ...player.position };
    player.nextDecisionTick = 0;
  }
}

function deliverIncomingCross({ api, simulation, attack }, { player, direction }) {
  const passer = attack.players.find(candidate => candidate.slot === 'RW');
  const fromPos = { x: 50 * direction, y: 5 };
  const eventIndex = api.emitSimulationEvent(simulation, { type: 'pass', time: simulation.time, fromId: passer.id,
    toId: player.id, teamId: attack.id, fromPos, toPos: { ...player.position } });
  simulation.statistics.teams[attack.id].passes++;
  Object.assign(simulation.ball, { position: { x: player.position.x + 3.6 * direction, y: player.position.y },
    velocity: { x: -8 * direction, y: 0 }, height: 3.15, verticalVelocity: -2,
    ownerId: null, carry: null, control: null, restart: null, heldBy: null, excludedId: null,
    teamId: attack.id, lastTouchTeamId: attack.id,
    flight: { eventIndex, teamId: attack.id, fromId: passer.id, toId: player.id, cross: true,
      fromPos, target: { ...player.position }, launchTick: simulation.tick } });
}

module.exports = { bicycleCareer };
