const { loadLab } = require('./lab.cjs');

/* A career match in open play with one carrier and nobody near him, so a strike is decided by the strike alone.
   `api` is the game it is played with, the laboratory's if none is given. `side` is the attacking team: 0 is the user's team, 1 the opponent. `beside` puts the ball that far to his right. */
function strikeFixture({ side = 0, position = { x: 0, y: 0 }, heading = 0, speed = 0, beside = 0, api = loadLab().api } = {}) {
  const scenario = api.createLabScenario({ seed: 3 });
  scenario.teams[0].id = 'user';
  scenario.ball.teamId = 'user';
  const simulation = api.createSimulation({ ...scenario, durationSeconds: 420, workload: true });
  spreadPlayers(simulation);
  const team = simulation.teams[side], carrier = team.players.at(-1);
  const velocity = { x: Math.cos(heading) * speed, y: Math.sin(heading) * speed };
  Object.assign(carrier, { position: { ...position }, heading, velocity, target: { ...position } });
  api.placeSimulationBall(simulation, { teamId: team.id, ownerId: carrier.id,
    position: { x: position.x + Math.cos(heading) * 0.35 - Math.sin(heading) * beside, y: position.y + Math.sin(heading) * 0.35 + Math.cos(heading) * beside } });
  return { api, simulation, team, carrier };
}

function spreadPlayers(simulation) {
  for (const [side, team] of simulation.teams.entries()) for (const [index, player] of team.players.entries()) {
    player.position = { x: (side ? 1 : -1) * 40, y: -28 + index * 5 };
    player.velocity = { x: 0, y: 0 };
    player.target = { ...player.position };
  }
}

function placeReceiver({ team, carrier }, { bearing, distance, index = 5 }) {
  const receiver = team.players[index], angle = carrier.heading + bearing;
  receiver.position = { x: carrier.position.x + Math.cos(angle) * distance, y: carrier.position.y + Math.sin(angle) * distance };
  receiver.target = { ...receiver.position };
  receiver.velocity = { x: 0, y: 0 };
  return receiver;
}

/* The motor's own control message, as team-control builds it for the player. */
function manualControl({ carrier }, { stick = { x: 0, y: 0, strength: 0 }, ...action }) {
  return { playerId: carrier.id, stick, run: false, derby: true, career: true, runner: null, ...action };
}

function stepUntil({ api, simulation }, control, { type, steps = 20 }) {
  const cursor = simulation.events.length;
  for (let count = 0; count < steps; count++) {
    api.stepSimulation(simulation, undefined, count ? { ...control, action: undefined, request: undefined, receiver: undefined, preparing: undefined } : control);
    const index = simulation.events.findIndex((event, at) => at >= cursor && event.type === type);
    if (index >= 0) return { event: simulation.events[index], steps: count + 1 };
  }
  return null;
}

const bearingOf = (heading, from, to) => {
  const angle = Math.atan2(to.y - from.y, to.x - from.x) - heading;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
};

module.exports = { strikeFixture, placeReceiver, manualControl, stepUntil, bearingOf };
