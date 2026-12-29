const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function career({ fixture = 0, manual = false, rivalKeeper = false } = {}) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};startMatch();setMatchView('3d')`);
  const { api } = game, sim = api.M.simulation;
  const team = sim.teams.find(t => (t.id === 'opponent') === rivalKeeper);
  const rivals = sim.teams.find(t => t !== team);
  const keeper = team.players.find(p => p.slot === 'GK'), direction = team.direction;
  for (const side of sim.teams) for (const player of side.players) {
    player.position = { x: direction * 15, y: side === team ? -25 : 25 };
    player.velocity = { x: 0, y: 0 };
  }
  Object.assign(api.careerControl(api.M), { manual, selectedId: keeper.id });
  keeper.position = { x: -45 * direction, y: 0 };
  keeper.heading = direction > 0 ? 0 : Math.PI;
  return { api, sim, team, rivals, keeper, direction };
}

function cross(c, { speed = 22, height = 1.65, gap = .4, outside = false, sameTeam = false } = {}) {
  const { api, sim, keeper, direction } = c;
  const side = sameTeam ? c.team : c.rivals;
  const winger = side.players.find(p => p.slot === 'RW'), striker = side.players.find(p => p.slot === 'ST');
  if (outside) keeper.position.x = -30 * direction;
  winger.position = { x: -47 * direction, y: 24 };
  striker.position = { x: -41 * direction, y: 3 };
  api.placeSimulationBall(sim, { teamId: side.id, ownerId: winger.id, position: winger.position });
  api.releaseSimulationPass(sim, winger, { toId: striker.id, target: striker.position, lofted: true, cross: true });
  assert.equal(sim.ball.flight.cross, true);
  Object.assign(sim.ball, { position: { x: keeper.position.x + gap * direction, y: .15 },
    velocity: { x: -speed * direction, y: 0 }, height, verticalVelocity: -1 });
  api.captureSimulationPlayerPositions(sim);
  sim.tick++;
  sim.time += api.MATCH_SIM_DATA.clock.stepSeconds;
  api.advanceSimulationFreeBall(sim);
}

for (const fixture of [0, 1]) for (const manual of [false, true]) for (const rivalKeeper of [false, true]) {
  test(`reachable fast cross is deflected once without a save: fixture ${fixture}, manual ${manual}, rival ${rivalKeeper}`, () => {
    const c = career({ fixture, manual, rivalKeeper });
    const { api, sim, keeper, team, direction } = c;
    cross(c);
    const punches = sim.events.filter(e => e.type === 'keeperPunch');
    assert.equal(punches.length, 1);
    const [event] = punches;
    assert.equal(event.fromId, keeper.id);
    assert.equal(event.teamId, team.id);
    assert.match(api.careerSimulationCommentary(event, { [keeper.id]: 'Kaleci' }), /yumruk/);
    assert.deepEqual([sim.ball.lastTouchId, sim.ball.lastTouchTeamId], [keeper.id, team.id]);
    assert.deepEqual([sim.ball.ownerId, sim.ball.heldBy, sim.ball.flight], [null, null, null]);
    assert.ok(sim.ball.velocity.x * direction > 0);
    assert.ok(sim.ball.position.x * direction > event.toPos.x * direction, 'only the time remaining after contact is advanced');
    assert.equal(sim.events.find(e => e.type === 'cross').success, false);
    assert.equal(sim.statistics.teams[team.id].saves, 0);
    assert.equal(api.captureSimulationFrame(sim).contacts.find(e => e.type === 'keeperPunch').height, event.height);
    const restored = api.restoreSimulation(api.snapshotSimulation(sim));
    assert.equal(restored.ball.lastTouchId, keeper.id);
    assert.equal(restored.events.filter(e => e.type === 'keeperPunch').length, 1);
  });
}

test('a catchable cross is held, a high one that comes slowly enough too; an out-of-reach, own-team or outside-box cross is not punched', () => {
  const held = career();
  cross(held, { speed: 8 });
  assert.equal(held.sim.ball.heldBy, held.keeper.id);
  const high = career();
  cross(high, { speed: 13, height: 2.65 });
  assert.equal(high.sim.ball.heldBy, high.keeper.id);
  for (const options of [{ height: 2.95 }, { gap: 3 }, { outside: true }, { sameTeam: true }]) {
    const c = career();
    cross(c, options);
    assert.equal(c.sim.events.filter(e => e.type === 'keeperPunch').length, 0);
    assert.equal(c.sim.ball.heldBy, null);
  }
});

function outlets(c) {
  const { api, sim, team, rivals, keeper, direction } = c;
  const marked = team.players[2], free = team.players[3], distant = team.players[4];
  keeper.instruction = 'shortGK';
  marked.position = { x: -33 * direction, y: 0 };
  free.position = { x: -32 * direction, y: 5 };
  distant.position = { x: 10 * direction, y: 0 };
  rivals.players[3].position = { x: -33 * direction, y: .4 };
  api.claimSimulationKeeperBall(sim, keeper);
  return { marked, free, distant };
}

for (const rivalKeeper of [false, true]) test(`automatic distribution chooses a nearby free outlet, rival ${rivalKeeper}`, () => {
  const c = career({ rivalKeeper });
  const { free } = outlets(c);
  c.sim.tick += 40;
  for (let tick = 0; tick < 20 && c.sim.ball.heldBy != null; tick++) { c.api.advanceSimulationKeeperPossession(c.sim); c.sim.tick++; }
  const event = c.sim.events.find(e => e.type === 'keeperDistribution');
  assert.equal(event.toId, free.id);
  assert.equal(event.kind, 'throw');
});

test('a manually selected marked receiver and loft choice are not overwritten', () => {
  const c = career({ manual: true });
  const { marked } = outlets(c);
  c.api.advanceSimulationKeeperPossession(c.sim, { derby: true, playerId: c.keeper.id, receiver: marked, request: { kind: 'loft' } });
  assert.equal(c.sim.ball.keeperPunt.outlet.toId, marked.id);
  for (let tick = 0; tick < 12 && c.sim.ball.heldBy != null; tick++) {
    c.sim.tick++;
    c.sim.time += c.api.MATCH_SIM_DATA.clock.stepSeconds;
    c.api.advanceSimulationKeeperPossession(c.sim);
  }
  const event = c.sim.events.find(e => e.type === 'keeperDistribution');
  assert.equal(event.toId, marked.id);
  assert.equal(event.kind, 'punt');
});

for (const fixture of [0, 1]) for (const height of [1.65, 1.98]) test(`3D gloves reach the observed punch, without moving the keeper root: fixture ${fixture}, height ${height}`, async () => {
  const { sceneFixture } = require('./support/simulation-scene.cjs');
  const c = career({ fixture });
  cross(c, { height, gap: .51 });
  const contact = c.api.captureSimulationFrame(c.sim).contacts.find(e => e.type === 'keeperPunch');
  const { actors, runtime, THREE } = await sceneFixture();
  const position = { x: contact.fromPos.x, y: 0, z: contact.fromPos.y };
  const ball = new THREE.Vector3(contact.toPos.x, contact.height + c.api.MATCH_SIM_DATA.ball.radius, contact.toPos.y);
  const player = { id: c.keeper.id, number: 1, teamId: c.team.id, direction: c.direction, slot: 'GK', motionMode: 'idle',
    distanceMetres: 0, position, velocity: { x: 0, y: 0, z: 0 }, heading: Math.PI / 2 * c.direction, keeper: {}, duel: {} };
  const frame = { players: [player], physicsTime: contact.time, matchTime: 0, half: 1, phase: 'playing', contacts: [contact],
    ball: { position: ball, velocity: { x: c.direction * 10, y: 0, z: 0 }, ownerId: null, heldBy: null } };
  actors.apply(frame);
  const actor = runtime.players[0], distance = runtime.handsOf(actor).distanceTo(ball);
  assert.ok(distance <= .17, `distance from gloves to ball: ${distance.toFixed(3)} m`);
  assert.equal(actor.model.position.x, position.x);
  assert.equal(actor.model.position.z, position.z);
});

test('a cross launched by the normal pass solver reaches the gloves and flies back out when there are men around the keeper', () => {
  const { api, sim, keeper, rivals, direction } = career();
  const winger = rivals.players.find(p => p.slot === 'RW'), striker = rivals.players.find(p => p.slot === 'ST');
  winger.position = { x: -47 * direction, y: 30 };
  striker.position = { x: -41 * direction, y: -5 };
  for (const [index, slot] of ['CAM', 'LW'].entries()) rivals.players.find(p => p.slot === slot).position = { x: keeper.position.x + index * 1.8 - .9, y: 1.1 };
  winger.attributes.passing = api.MATCH_SIM_DATA.attributes.maximum;
  api.placeSimulationBall(sim, { teamId: rivals.id, ownerId: winger.id, position: winger.position });
  api.releaseSimulationPass(sim, winger, { toId: striker.id, target: keeper.position, lofted: true, cross: true });
  for (let tick = 0; tick < 30 && sim.ball.flight?.cross; tick++) {
    api.captureSimulationPlayerPositions(sim);
    sim.tick++;
    sim.time += api.MATCH_SIM_DATA.clock.stepSeconds;
    api.advanceSimulationFreeBall(sim);
  }
  const punch = sim.events.find(event => event.type === 'keeperPunch');
  assert.ok(punch);
  assert.equal(punch.fromId, keeper.id);
  assert.ok(sim.ball.velocity.x * direction > 0);
  api.consumeExperimentalEvents(sim.time);
  assert.match(api.M.events.find(event => event.type === 'keeperPunch').text, /yumruk/);
});
