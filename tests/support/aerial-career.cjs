/* A career match with everybody out of the way but the men a test is about, and a ball in the air on its way to them. */
const { loadGame } = require('./game.cjs');

const SENT = {
  cross: { cross: true }, longPass: {}, clearance: null, punt: {}, throwIn: {},
};

function aerialCareer({ direction = 1, salt = 73, manual = false } = {}) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=${salt};startMatch()`);
  const { api } = game, simulation = api.M.simulation, controller = api.careerControl(api.M);
  simulation.teams.forEach(team => { team.direction = team.id === 'user' ? direction : -direction; });
  Object.assign(simulation.match, { phase: 'playing', restart: null });
  api.resumeLive();
  park(simulation);
  controller.manual = manual;
  const teamOf = id => simulation.teams.find(team => team.id === id);
  return { game, api, simulation, controller, direction, user: teamOf('user'), opponent: teamOf('opponent') };
}

// Far from everything, on the other side of the pitch, each in a place of his own.
function park(simulation) {
  for (const [side, team] of simulation.teams.entries()) for (const [index, player] of team.players.entries()) {
    const place = player.slot === 'GK' ? { x: -50 * team.direction, y: 0 } : { x: (index % 4 - 2) * 4 + side * 2, y: -31 + Math.floor(index / 4) * 4 };
    Object.assign(player, { position: place, target: { ...place }, velocity: { x: 0, y: 0 }, nextDecisionTick: 0 });
  }
}

function put(player, place, { heading = 0, velocity = { x: 0, y: 0 }, height = 181, skill = 75 } = {}) {
  Object.assign(player, { position: { ...place }, target: { ...place }, velocity: { ...velocity }, heading, height });
  for (const name of ['strength', 'positioning', 'pace', 'finishing', 'tackling', 'technique', 'passing', 'composure', 'firstTouch']) player.attributes[name] = skill;
}

/* The ball leaves `from` and is at `to`, so high, after so many seconds; `sent` is how. */
function send({ api, simulation }, { by, sent = 'cross', from, to, height = 1.9, seconds = 1.6 }) {
  const { ball } = simulation, launch = api.launchToArriveIn({ position: from, height: .1 }, { position: to, height }, { seconds, contact: { right: 0, above: 0 } });
  const type = sent === 'clearance' ? 'clearance' : 'pass', team = simulation.teams.find(({ id }) => id === by.teamId), mate = nearest(team.players.filter(player => player.id !== by.id), to);
  const eventIndex = api.emitSimulationEvent(simulation, { type, time: simulation.time, fromId: by.id, toId: mate.id, teamId: by.teamId, fromPos: { ...from }, toPos: { ...to }, lofted: true, success: type === 'pass' ? null : true });
  if (type === 'pass') simulation.statistics.teams[by.teamId].passes++;
  Object.assign(ball, launch, { ownerId: null, carry: null, control: null, restart: null, heldBy: null, shot: null, excludedId: by.id, controlAfterTick: simulation.tick + 5, teamId: by.teamId, lastTouchId: by.id, lastTouchTeamId: by.teamId,
    flight: SENT[sent] && { eventIndex, teamId: by.teamId, fromId: by.id, toId: mate.id, fromPos: { ...from }, target: { ...to }, launchTick: simulation.tick, ...SENT[sent] } });
  return eventIndex;
}

const nearest = (players, place) => players.reduce((best, next) => Math.hypot(next.position.x - place.x, next.position.y - place.y) < Math.hypot(best.position.x - place.x, best.position.y - place.y) ? next : best);

// Plays on until `found` says so, at most `steps` steps, and gives what it said.
function playUntil({ api, simulation }, found, { steps = 40, each = () => {} } = {}) {
  for (let step = 0; step < steps; step++) {
    api.stepSimulation(simulation);
    each(simulation);
    const result = found(simulation);
    if (result) return result;
  }
  return null;
}

module.exports = { aerialCareer, put, send, playUntil };
