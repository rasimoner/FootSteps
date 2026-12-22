const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function setup(fixture, manual) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.fixture=${fixture};S.matchSalt=73;startMatch();pauseLive();setCareerControl(M,${manual},()=>({}))`);
  return game;
}

function foul(api, side, { index = 4, speed = 1, inBox = false } = {}) {
  const sim = api.M.simulation;
  const team = sim.teams.find(t => t.id === side);
  const rival = sim.teams.find(t => t !== team);
  const offender = team.players[index], victim = rival.players.at(-1);
  const x = inBox ? rival.direction * 43 : 0;
  Object.assign(victim, { position: { x, y: 0 }, heading: rival.direction > 0 ? 0 : Math.PI, velocity: { x: 0, y: 0 } });
  offender.position = { x: x + 0.2 * rival.direction, y: 0 };
  api.placeSimulationBall(sim, { position: { ...victim.position }, teamId: victim.teamId, ownerId: victim.id });
  api.recordSimulationFoul(sim, offender, { victim, kind: 'standing', speed });
  api.consumeExperimentalEvents(sim.time);
  return offender;
}

for (const fixture of [0, 1]) for (const manual of [false, true]) for (const side of ['user','opponent']) {
  test(`warnings and persistent cautions are per player, fixture ${fixture}, manual ${manual}, ${side}`, () => {
    const { api } = setup(fixture, manual);
    const offender = foul(api, side);
    foul(api, side);
    const unrelated = foul(api, side, { index: 5 });
    assert.equal(unrelated.yellowCards, 0);
    foul(api, side);
    assert.equal(offender.yellowCards, 0);
    assert.equal(api.M.simulation.events.filter(e => e.type === 'foul' && e.persistentWarning).length, 1);
    assert.ok(api.M.events.some(e => e.type === 'foul' && e.text?.includes('uyardı')));
    foul(api, side);
    assert.equal(offender.yellowCards, 1);
    assert.equal(api.M.simulation.events.findLast(e => e.type === 'yellow').persistentCaution, true);
    assert.equal(api.M.simulation.ball.restart.kind, 'freeKick');
    for (let i = 0; i < 3; i++) foul(api, side);
    assert.equal(offender.yellowCards, 1);
    assert.equal(offender.sentOff, false);
    foul(api, side);
    assert.equal(offender.yellowCards, 2);
    assert.equal(offender.sentOff, true);
    assert.deepEqual([api.M.simulation.statistics.teams[side].yellow, api.M.simulation.statistics.teams[side].red], [2, 1]);
  });
}

test('persistent infringement survives saving and does not change a penalty into a free kick', () => {
  const game = setup(0, false);
  foul(game.api, 'user');
  foul(game.api, 'user');
  foul(game.api, 'user');
  game.api.save();
  const { api } = loadGame({ storage: new Map(game.storage), quiet: true });
  const offender = foul(api, 'user', { inBox: true });
  assert.equal(offender.yellowCards, 1);
  assert.equal(api.M.simulation.ball.restart.kind, 'penalty');
});

test('a severity-based booking resets the accumulation, and reference rules are unchanged', () => {
  const { api } = setup(0, false);
  foul(api, 'user'); foul(api, 'user');
  // High enough to meet the ordinary yellow threshold without an immediate red.
  const offender = foul(api, 'user', { speed: 23 });
  assert.equal(offender.yellowCards, 1);
  assert.equal(api.M.simulation.events.findLast(e => e.type === 'yellow').persistentCaution, undefined);
  for (let i = 0; i < 3; i++) foul(api, 'user');
  assert.equal(offender.yellowCards, 1);
  const reference = setup(0, false).api;
  reference.M.simulation.clock.model = 'reference';
  const original = foul(reference, 'user');
  for (let i = 0; i < 5; i++) foul(reference, 'user');
  assert.equal(original.yellowCards, 0);
});
