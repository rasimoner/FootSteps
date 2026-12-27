const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { labFixture, plain } = require('./support/lab.cjs');

function fixture() {
  const { api } = loadGame({ page: 'santra.html', quiet: true });
  const session = api.createSantraPilot();
  return { api, session, sim: session.simulation, step: input => api.stepSantraPilot(session, input) };
}

const drive = { x: 1, y: 0 };
const pass = { x: 0, y: 0, pass: true };
const otherPlayers = ({ sim, session }) => plain(sim.teams.flatMap(team => team.players).filter(p => p.id !== session.selectedId));

test('stick steers only the selected carrier and leaves both AI plans alone', () => {
  const a = fixture(), b = fixture();
  assert.deepEqual(plain(a.sim), plain(b.sim));
  a.step(drive);
  b.step({ x: 0, y: 1 });
  assert.deepEqual(otherPlayers(a), otherPlayers(b));
  const carrier = f => f.sim.teams[0].players.find(p => p.id === f.session.selectedId);
  assert.ok(carrier(a).velocity.x > 0 && carrier(b).velocity.y > 0);
  assert.equal(a.sim.time, .1);
  for (let i = 0; i < 8; i++) a.step(drive);
  assert.ok(a.sim.events.some(e => e.type === 'dribble' && e.touches > 0));
  assert.ok(otherPlayers(a).some(p => p.teamId === 'home' && p.role === 'support'));
  assert.ok(otherPlayers(a).some(p => p.teamId === 'away' && Math.hypot(p.velocity.x, p.velocity.y) > 0));
});

test('a completed pass changes control only at first touch, with no clock or position reset', () => {
  const { session, sim, step } = fixture(), original = session.selectedId;
  step(pass);
  assert.ok(sim.ball.flight);
  assert.equal(sim.ball.ownerId, null);
  const receiver = sim.ball.flight.toId;
  const sent = sim.events[sim.ball.flight.eventIndex];
  for (let n = 0; n < 30 && !sim.ball.ownerId; n++) {
    assert.equal(session.selectedId, original);
    step(drive);
  }
  assert.equal(sim.ball.ownerId, receiver);
  assert.equal(sent.success, true);
  assert.equal(sent.actualToId, receiver);
  assert.equal(session.selectedId, receiver);
  assert.ok(sim.events.some(e => e.type === 'firstTouch' && e.toId === receiver));
  assert.equal(session.simulation, sim);
  checkReceiverMovement(sim, step, receiver);
});

function checkReceiverMovement(sim, step, receiver) {
  const player = sim.teams[0].players.find(p => p.id === receiver);
  const start = { ...player.position }, tick = sim.tick;
  step({ x: 0, y: -1 });
  assert.ok(player.target.y < start.y);
  assert.equal(sim.tick, tick + 1);
  assert.ok(Math.hypot(player.position.x - start.x, player.position.y - start.y) <= player.limits.maxSpeed * .1);
}

test('a real interception ends the attack without selecting the opponent', () => {
  const { session, sim, step } = fixture(), original = session.selectedId;
  for (let i = 0; i < 15; i++) step(drive);
  step({ ...drive, pass: true });
  const { fromPos, target } = sim.ball.flight;
  sim.teams[1].players[2].position = { x: (fromPos.x + target.x) / 2, y: (fromPos.y + target.y) / 2 };
  for (let i = 0; i < 30 && !session.end; i++) step({});
  const interception = sim.events.find(e => e.type === 'interception' && e.success);
  assert.ok(interception && sim.teams[1].players.some(p => p.id === interception.toId));
  assert.equal(sim.ball.ownerId, interception.toId);
  assert.equal(session.selectedId, original);
  assert.equal(session.end, 'lost');
});

test('pass tapped between touches is buffered and released once by the carrier', () => {
  const { session, sim, step } = fixture();
  const source = session.selectedId;
  step(drive);
  assert.ok(sim.ball.carry && !sim.ball.ownerId);
  step(pass);
  for (let i = 0; i < 25 && session.selectedId === source; i++) step({});
  assert.equal(sim.events.filter(e => e.type === 'pass').length, 1);
  assert.notEqual(session.selectedId, source);
  assert.equal(sim.ball.ownerId, session.selectedId);
});

test('the normal manager step remains autonomous and deterministic when no control is supplied', () => {
  const a = labFixture(), b = labFixture();
  for (let n = 0; n < 120; n++) {
    a.api.stepSimulation(a.simulation);
    b.api.stepSimulation(b.simulation, undefined, null);
  }
  assert.deepEqual(plain(a.simulation), plain(b.simulation));
  assert.ok(a.simulation.events.some(e => e.type === 'pass' && !e.restartKind));
});

test('manual steering never starts an automatic skill against a nearby defender', () => {
  const { api, sim, session, step } = fixture();
  const owner = session.team.players.find(p => p.id === session.selectedId);
  owner.position.x += 4;
  sim.ball.position.x += 4;
  owner.attributes.technique = owner.attributes.dribbling = 95;
  const defender = sim.teams[1].players.find(p => p.slot === 'RCB');
  defender.position = { x: owner.position.x + 2.7, y: owner.position.y };
  assert.ok(api.chooseSimulationGroundSkill(sim, owner));
  step(drive);
  assert.equal(sim.ball.carry?.skill, undefined);
  assert.equal(sim.ball.ownerId, null);
});
