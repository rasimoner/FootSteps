const assert = require('node:assert/strict');
const { loadGame } = require('../../tests/support/game.cjs');
const { minutes, defaultMinutes } = require('../../src/data/match-duration.json');
const { pitch, match } = require('../../src/data/match-sim.json');

const skills = ['pace', 'acceleration', 'finishing', 'shooting', 'passing', 'dribbling', 'technique', 'tackling', 'positioning',
  'vision', 'offBall', 'composure', 'strength', 'physical', 'defending', 'stamina'];

function configureCareer(game, options) {
  game.run('S=fresh();init()');
  const { S } = game.api;
  S.fixture = options.fixture % S.schedule.length;
  S.matchSalt = options.seed;
  S.matchDurationMinutes = options.minutes ?? defaultMinutes;
  assert.ok(minutes.includes(S.matchDurationMinutes));
  Object.assign(S.plan, options.userTactics ?? {}, { teamInstructions: options.orders ?? [] });
  if (options.skillDelta) for (const player of S.players) boostPlayer(player, options.skillDelta);
  game.api.startMatch();
  if (options.opponentTactics) configureOpponent(game.api, options.opponentTactics);
}

function boostPlayer(player, delta) {
  const shifted = value => Math.max(1, Math.min(99, value + delta));
  for (const key of skills) if (Number.isFinite(player[key])) player[key] = shifted(player[key]);
  if (player.gk) for (const key of Object.keys(player.gk)) player.gk[key] = shifted(player.gk[key]);
}

function configureOpponent(api, tactics) {
  const simulation = api.M.simulation;
  // Explicit comparison arms pin the rival's instructions; normal arms preserve dynamic AI.
  delete simulation.teams.find(team => team.id === 'opponent').coachStyle;
  api.commandSimulationTactics(simulation, { teamId: 'opponent', tactics });
}

function resumeCareer(api) {
  if (api.M.reason === 'half') api.startSecondHalf();
  if (api.M.requiredSubstitution) {
    const bench = api.eligibleSubstitutes()[0];
    if (bench) api.queueExperimentalSubstitution({ outId: api.M.requiredSubstitution.playerId, inId: bench.id });
  }
  if (api.M.pause && api.M.reason !== 'half') api.resumeLive();
}

function assertSample(simulation) {
  assert.ok(simulation.workload.enabled && simulation.clock.model === 'natural');
  const players = simulation.teams.flatMap(team => team.players);
  assert.equal(new Set(players.map(player => player.id)).size, players.length);
  for (const player of players) {
    assert.ok([player.position.x, player.position.y, player.velocity.x, player.velocity.y, player.attributes.fitness].every(Number.isFinite));
    assert.ok(Math.abs(player.position.x) <= pitch.length / 2 + 1e-6 && Math.abs(player.position.y) <= pitch.width / 2 + 1e-6);
  }
  if (simulation.ball.ownerId != null) {
    const owner = players.find(player => player.id === simulation.ball.ownerId);
    assert.ok(owner && !owner.sentOff && owner.teamId === simulation.ball.teamId);
  }
}

function assertCompleted(simulation) {
  assert.equal(simulation.match.phase, 'ended');
  assert.equal(simulation.matchTime, match.fullSeconds);
  assert.equal(simulation.events.filter(event => event.type === 'end').length, 1);
  const roster = new Map([...simulation.teams.flatMap(team => team.players), ...simulation.departed].map(player => [player.id, player.teamId]));
  for (const event of simulation.events.filter(event => event.type === 'pass' && event.toId != null)) {
    assert.equal(roster.get(event.fromId), event.teamId);
    assert.equal(roster.get(event.toId), event.teamId);
  }
  for (const team of simulation.teams) {
    const rows = simulation.events;
    const stats = simulation.statistics.teams[team.id];
    assert.equal(simulation.match.score[team.id], rows.filter(event => event.type === 'goal' && event.teamId === team.id).length);
    assert.equal(stats.passes, rows.filter(event => event.type === 'pass' && event.teamId === team.id).length);
    for (const field of ['foul','yellow','red']) assert.equal(stats[field === 'foul' ? 'fouls' : field],
      rows.filter(event => event.type === field && roster.get(event.fromId) === team.id).length);
  }
}

function sampleTeams(simulation) {
  if (simulation.match.phase !== 'playing') return [];
  return simulation.teams.map(team => {
    const active = team.players.filter(player => player.slot !== 'GK' && !player.sentOff);
    const defenders = active.filter(player => player.line === 'defence');
    const mean = values => values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
    const centre = mean(active.map(player => player.position.y));
    return { id: team.id, defending: simulation.ball.teamId !== team.id,
      line: mean(defenders.map(player => player.position.x * team.direction)),
      width: Math.sqrt(mean(active.map(player => (player.position.y - centre) ** 2))),
      pressurePlayers: active.filter(player => ['press','pressLane'].includes(player.role)).length };
  });
}

function startingTeam(team) {
  const keys = ['pace','acceleration','passing','finishing','stamina','fitness'];
  const players = team.players.filter(player => player.slot !== 'GK');
  return { tactics: { ...team.tactics }, traits: Object.fromEntries(keys.map(key => [key,
    players.reduce((total, player) => total + player.attributes[key], 0) / players.length])) };
}

function playCurrentCareer(options) {
  const game = loadGame({ quiet: true, root: options.root });
  configureCareer(game, options);
  const { api } = game, baseline = new Map(api.M.simulation.teams.flatMap(team => team.players).map(player => [player.id, player.attributes.fitness]));
  const starting = Object.fromEntries(api.M.simulation.teams.map(team => [team.id, startingTeam(team)]));
  const samples = [];
  for (let guard = 0; !api.M.finished && guard < 300; guard++) {
    resumeCareer(api);
    api.advanceExperimentalSeconds(10);
    assertSample(api.M.simulation);
    samples.push(...sampleTeams(api.M.simulation));
  }
  assertCompleted(api.M.simulation);
  return { simulation: api.M.simulation, baseline, samples, starting };
}

module.exports = { playCurrentCareer, configureCareer, resumeCareer, assertSample, assertCompleted };
