const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');

function career(fixture = 0) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};startMatch()`);
  return game;
}

function context(game) {
  const { api } = game, sim = api.M.simulation;
  const user = sim.teams.find(team => team.id === 'user'), opponent = sim.teams.find(team => team.id === 'opponent');
  return { api, sim, user, opponent };
}

function actualCorner({ api, sim, user, opponent }) {
  api.placeSimulationBall(sim, { teamId: opponent.id, position: { x: 51, y: 20 } });
  const before = { ...sim.ball, position: { x: 52.3, y: 20 }, velocity: { x: 5, y: 0 } };
  Object.assign(sim.ball, { position: { x: 52.8, y: 20 }, lastTouchTeamId: opponent.id });
  api.resolveSimulationBallOut(sim, before, { startTime: sim.time, seconds: .1 });
  sim.time += .1;
  assert.equal(sim.ball.restart.kind, 'corner');
  assert.equal(sim.ball.restart.teamId, user.id);
}

for (const fixture of [0, 1]) test(`actual corner awarded and taken counts once; correct home/away index ${fixture}`, () => {
  const game = career(fixture), c = context(game), { api, sim } = c;
  actualCorner(c);
  api.consumeExperimentalEvents(sim.time);
  const index = api.userSide();
  assert.equal(api.M.stats.corners[index], 1);
  for (let i = 0; i < 1000 && sim.ball.restart; i++) api.stepSimulation(sim);
  api.consumeExperimentalEvents(sim.time);
  assert.equal(api.M.stats.corners[index], 1);
  assert.equal(api.M.stats.corners[1 - index], 0);
  assert.ok(api.matchStatisticsRows().some(row => row[0] === 'Korner'));
  assert.ok(!api.matchStatisticsRows().some(row => row[0] === 'Geçici çizgi duruşu'));
});

test('real cross, offside and goalkeeper distribution are narrated and counted on their own teams', () => {
  const game = career(), { api, sim, user, opponent } = context(game);
  const winger = user.players.find(p => p.slot === 'RW'), receiver = user.players.find(p => p.slot === 'ST');
  winger.position = { x: 30, y: 25 };
  receiver.position = { x: 41, y: 0 };
  api.placeSimulationBall(sim, { teamId: 'user', ownerId: winger.id, position: { ...winger.position } });
  api.releaseSimulationPass(sim, winger, { toId: receiver.id, target: { ...receiver.position }, lofted: true, cross: true });
  api.emitSimulationEvent(sim, { type: 'offside', fromId: opponent.players[8].id, teamId: 'opponent', success: false });
  api.emitSimulationEvent(sim, { type: 'keeperDistribution', fromId: user.players[0].id, toId: winger.id, teamId: 'user', kind: 'throw', success: true });
  api.consumeExperimentalEvents(sim.time);
  assert.equal(api.M.stats.crosses[api.userSide()], 1);
  assert.equal(api.M.stats.offsides[1 - api.userSide()], 1);
  assert.ok(api.M.events.some(e => e.type === 'cross'));
  assert.ok(api.M.events.some(e => e.type === 'offside'));
  assert.match(api.M.events.find(e => e.type === 'keeperDistribution').text, /eliyle|elle/);
});

test('a real completed pass leading to a shot counts a key pass before any goal, and the goal does not double count', () => {
  const game = career(), { api, sim, user } = context(game);
  const passer = user.players[4], shooter = user.players.at(-1);
  passer.position = { x: 5, y: 0 }; shooter.position = { x: 30, y: 0 };
  api.placeSimulationBall(sim, { teamId: 'user', ownerId: passer.id, position: { ...passer.position } });
  api.releaseSimulationPass(sim, passer, { toId: shooter.id, target: { ...shooter.position }, lofted: false });
  api.settleSimulationPass(sim, { playerId: shooter.id, teamId: user.id, controlled: true, position: shooter.position });
  api.acquireSimulationBall(sim, shooter);
  api.requestSimulationShot(sim);
  const shotIndex = sim.ball.shot.eventIndex;
  assert.equal(sim.events[shotIndex].assistId, passer.id);
  assert.equal(api.simulationPlayerRatings(sim)[passer.id].keyPasses, 1);
  assert.equal(api.simulationPlayerRatings(sim)[passer.id].progressivePasses, 1);
  api.emitSimulationEvent(sim, { type: 'goal', teamId: user.id, fromId: shooter.id, assistId: passer.id, shotId: shotIndex });
  const row = api.simulationPlayerRatings(sim)[passer.id];
  assert.equal(row.keyPasses, 1);
  assert.equal(row.assists, 1);
});

test('off-ball running is counted once per actual forward run, not every tick, and persists through a checkpoint', () => {
  const game = career(), { api, sim, user } = context(game);
  const carrier = user.players[5], runner = user.players.at(-1);
  api.placeSimulationBall(sim, { teamId: user.id, position: { ...carrier.position }, ownerId: carrier.id });
  runner.role = 'depth'; runner.gait = 'run';
  runner.velocity = { x: 4 * user.direction, y: 0 };
  const step = (state, player) => { state.tick++; state.time += .1; player.position.x += .4 * user.direction; api.observeSimulationOffBallRuns(state); };
  for (let i = 0; i < 8; i++) step(sim, runner);
  const restored = api.restoreSimulation(api.snapshotSimulation(sim));
  const restoredRunner = restored.teams.find(t => t.id === 'user').players.find(p => p.id === runner.id);
  for (let i = 0; i < 30; i++) { step(sim, runner); step(restored, restoredRunner); }
  assert.equal(sim.events.filter(e=>e.type==='offBallRun' && e.fromId===runner.id).length, 1);
  assert.deepEqual(plain(restored.events), plain(sim.events));
  assert.equal(api.simulationPlayerRatings(sim)[runner.id].runs, 1);
});

test('tackle commentary uses the V2 defender identity and not the V1 carrier interpretation', () => {
  const game = career(), { api, sim, user, opponent } = context(game);
  const defender = user.players[2], victim = opponent.players[10];
  api.emitSimulationEvent(sim, { type: 'tackle', fromId: defender.id, toId: victim.id, result: 'won', contact: 'ball', success: true });
  api.consumeExperimentalEvents(sim.time);
  const event = api.M.events.find(e => e.type === 'tackle');
  assert.match(api.presentationEvent(event).text, new RegExp(api.M.simulationNames[defender.id]));
  assert.doesNotMatch(api.presentationEvent(event).text, /Oyuncu topu kazandı/);
});

test('an unfinished or intercepted progressive pass never earns a statistic', () => {
  const game = career(), { api, sim, user, opponent } = context(game);
  const passer = user.players[4], receiver = user.players.at(-1);
  passer.position = { x: 5, y: 0 }; receiver.position = { x: 30, y: 0 };
  api.placeSimulationBall(sim, { teamId: user.id, ownerId: passer.id, position: { ...passer.position } });
  api.releaseSimulationPass(sim, passer, { toId: receiver.id, target: { ...receiver.position }, lofted: false });
  api.consumeExperimentalEvents(sim.time);
  assert.equal(api.M.stats.progressivePasses[api.userSide()], 0);
  api.settleSimulationPass(sim, { playerId: opponent.players[4].id, teamId: opponent.id, controlled: true, position: receiver.position });
  api.consumeExperimentalEvents(sim.time);
  assert.equal(api.M.stats.progressivePasses[api.userSide()], 0);
  assert.equal(api.simulationPlayerRatings(sim)[passer.id].progressivePasses, 0);
});

test('an older active save rebuilds corners from the real motor without counting an award twice', () => {
  const game = career(), c = context(game), { api, sim } = c;
  actualCorner(c);
  api.consumeExperimentalEvents(sim.time);
  api.save();
  const raw = JSON.parse(game.storage.get('msv4'));
  raw.schemaVersion = 13;
  raw.activeMatchV71.stats.corners = [0, 0];
  const restored = loadGame({ storage: new Map([['msv4', JSON.stringify(raw)]]), quiet: true });
  const index = restored.api.userSide();
  assert.equal(restored.api.M.stats.corners[index], 1);
  restored.api.consumeExperimentalEvents(restored.api.M.simulation.time);
  assert.equal(restored.api.M.stats.corners[index], 1);
  assert.equal(restored.api.S.schemaVersion, restored.api.SAVE_SCHEMA);
});

test('normal live play produces authentic off-ball runs rather than only scripted fixtures', () => {
  const game = career(), { api, sim } = context(game);
  api.advanceExperimentalSeconds(130);
  const runs = sim.events.filter(e => e.type === 'offBallRun');
  assert.ok(runs.length > 0);
  assert.ok(runs.every(e => e.distance >= 5 && e.fromId !== e.carrierId));
  assert.equal(api.M.stats.offBallRuns.reduce((a, b) => a + b), runs.length);
  assert.equal(api.matchStatisticsRows().length, 19);
});

test('observational runs cannot evict a recent 3D contact or change the animation cue budget', () => {
  const game = career(), { api, sim, user } = context(game);
  const fromId = user.players[4].id;
  api.emitSimulationEvent(sim, { type: 'tackle', fromId, toPos: { x: 40, y: 0 }, success: true });
  const before = plain(api.capturePresentationContacts(sim));
  for (let i = 0; i < 60; i++) api.emitSimulationEvent(sim, { type: 'offBallRun', fromId, teamId: user.id, distance: 5 });
  assert.deepEqual(plain(api.capturePresentationContacts(sim)), before);
});

test('pass and cross outcomes and settled distance are identical whether observed live or after resolution', () => {
  const project = (early) => {
    const game = career(), { api, sim, user } = context(game);
    const winger = user.players.find(p => p.slot === 'RW'), receiver = user.players.find(p => p.slot === 'ST');
    winger.position = { x: 30, y: 25 };
    receiver.position = { x: 41, y: 0 };
    api.placeSimulationBall(sim, { teamId: 'user', ownerId: winger.id, position: { ...winger.position } });
    api.releaseSimulationPass(sim, winger, { toId: receiver.id, target: { ...receiver.position }, lofted: true, cross: true });
    if (early) api.consumeExperimentalEvents(sim.time);
    api.settleSimulationPass(sim, { playerId: receiver.id, teamId: user.id, controlled: true, position: { x: 38, y: 5 } });
    api.consumeExperimentalEvents(sim.time);
    return plain(api.M.events.filter(e => ['pass', 'cross'].includes(e.type)));
  };
  const live = project(true), delayed = project(false);
  assert.deepEqual(live, delayed);
  assert.equal(live.length, 2);
  assert.ok(live.every(event => event.success));
  assert.ok(live[0].distance < Math.hypot(11, 25));
});
