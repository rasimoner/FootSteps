const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function career({ fixture = 0, manual = false, opponentOffender = false } = {}) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};startMatch();setMatchView('3d')`);
  const { api } = game, sim = api.M.simulation;
  const [user, opponent] = ['user', 'opponent'].map(id => sim.teams.find(team => team.id === id));
  const [offenders, beneficiaries] = opponentOffender ? [opponent, user] : [user, opponent];
  const offender = offenders.players[4], victim = beneficiaries.players.at(-1);
  const userPlayer = api.userSquad().find(player => player.id === (opponentOffender ? victim.id : offender.id));
  const side = opponentOffender ? 1 - api.userSide() : api.userSide();
  Object.assign(api.careerControl(api.M), { manual, selectedId: opponentOffender ? victim.id : offender.id });
  return { game, api, sim, offender, victim, userPlayer, side, direction: beneficiaries.direction };
}

function foul({ api, sim, offender, victim, direction }, { speed = 8, x = 0, forwardSpeed = 0 } = {}) {
  Object.assign(victim, { position: { x, y: 0 }, heading: direction > 0 ? 0 : Math.PI, velocity: { x: forwardSpeed * direction, y: 0 } });
  offender.position = { x: x - 5 * direction, y: 0 };
  api.placeSimulationBall(sim, { position: { ...victim.position }, teamId: victim.teamId, ownerId: victim.id });
  api.recordSimulationFoul(sim, offender, { victim, kind: 'sliding', speed });
  api.consumeExperimentalEvents(sim.time);
}

function cards({ userPlayer }) { return [userPlayer.yellow, userPlayer.red]; }

function assertAttribution({ api, sim, offender, victim, side }, types) {
  const raw = sim.events.filter(event => types.includes(event.type));
  assert.ok(raw.every(event => event.teamId === victim.teamId), 'raw team still receives the restart');
  const events = api.M.events.filter(event => types.includes(event.type));
  assert.ok(events.length > 0);
  for (const event of events) {
    assert.equal(event.side, side);
    assert.equal(event.fromId, offender.id);
    assert.equal(event.playerId, offender.teamId === 'user' ? offender.id : null);
    assert.equal(event.ballSide, victim.teamId === 'user' ? 'user' : 'opp');
  }
}

for (const fixture of [0, 1]) for (const manual of [false, true]) for (const opponentOffender of [false, true]) {
  test(`two yellows count once each and send off the correct player: fixture ${fixture}, ${manual ? 'player' : 'manager'}, ${opponentOffender ? 'rival' : 'user'}`, () => {
    const c = career({ fixture, manual, opponentOffender });
    const { api, sim, offender, victim } = c, before = cards(c);
    foul(c);
    assert.equal(sim.ball.restart.teamId, victim.teamId);
    assert.equal(sim.ball.restart.kind, 'freeKick');
    assert.deepEqual(cards(c), [before[0] + Number(!opponentOffender), before[1]]);
    foul(c);
    assert.deepEqual(cards(c), [before[0] + 2 * Number(!opponentOffender), before[1] + Number(!opponentOffender)]);
    assert.deepEqual(['fouls', 'yellow', 'red'].map(key => sim.statistics.teams[offender.teamId][key]), [2, 2, 1]);
    assert.equal(offender.sentOff, true);
    assert.equal(api.M.events.filter(event => event.type === 'yellow').length, 1);
    assert.equal(api.M.events.find(event => event.type === 'red').secondYellow, true);
    assertAttribution(c, ['foul', 'yellow', 'red']);
  });
}

test('a straight red in the box adds no yellow and awards the victim the penalty', () => {
  const c = career();
  const before = cards(c);
  foul(c, { speed: 16, x: 42 * c.direction });
  assert.equal(c.sim.ball.restart.kind, 'penalty');
  assert.equal(c.sim.ball.restart.teamId, c.victim.teamId);
  assert.deepEqual(cards(c), [before[0], before[1] + 1]);
  assertAttribution(c, ['foul', 'red']);
});

test('advantage stays with the victim and a saved match does not reapply a booked card', () => {
  const c = career(), before = cards(c);
  foul(c, { forwardSpeed: 2 });
  assert.equal(c.sim.referee.advantage.foul.teamId, c.victim.teamId);
  assert.equal(c.sim.ball.ownerId, c.victim.id);
  assertAttribution(c, ['foul', 'yellow']);
  c.api.save();
  const restored = loadGame({ storage: new Map(c.game.storage), quiet: true }).api;
  restored.consumeExperimentalEvents(restored.M.simulation.time);
  const player = restored.userSquad().find(player => player.id === c.offender.id);
  assert.equal(player.yellow, before[0] + 1);
  assert.equal(player.red, before[1]);
  assert.equal(restored.M.events.find(event => event.type === 'yellow').playerId, c.offender.id);
});
