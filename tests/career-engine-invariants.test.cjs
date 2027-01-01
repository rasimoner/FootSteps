const test = require('node:test');
const assert = require('node:assert/strict');
const { loadNativeLab, loadLab } = require('./support/lab.cjs');

// Carry forward the useful V1 whole-match invariants, not historical score
// distributions or coordinate-specific thresholds. The current lab uses the career adapter.
const STEPS_OUT_METRES = 1.5; // the man who takes a corner

function assertLiveState(sim, pitch) {
  const players = sim.teams.flatMap(team => team.players);
  assert.equal(new Set(players.map(player => player.id)).size, players.length);
  for (const player of players) {
    assert.ok([player.position.x, player.position.y, player.velocity.x, player.velocity.y, player.heading, player.attributes.fitness].every(Number.isFinite));
    const out = takesCorner(sim, player) ? STEPS_OUT_METRES : 1e-6;
    assert.ok(Math.abs(player.position.x) <= pitch.length / 2 + 1e-6, player.id);
    assert.ok(Math.abs(player.position.y) <= pitch.width / 2 + out, player.id);
  }
  assert.ok([sim.ball.position.x, sim.ball.position.y, sim.ball.height].every(Number.isFinite));
  assert.ok(sim.teams.some(team => team.id === sim.ball.teamId));
  if (sim.ball.ownerId != null) {
    const owner = players.find(player => player.id === sim.ball.ownerId);
    assert.ok(owner && !owner.sentOff);
    assert.equal(owner.teamId, sim.ball.teamId);
  }
}

// He takes it, or has just taken it and is on his way back.
function takesCorner({ ball: { restart }, events }, { id }) {
  return restart?.kind === 'corner' ? restart.takerId === id : events.findLast(({ type }) => type === 'corner')?.fromId === id;
}

function stressInput(api, fixture) {
  const input = api.createCareerLabInput({ seed: 101 + fixture * 37, minutes: [3, 5, 7][fixture % 3],
    formation: fixture % 2 ? '4-4-2' : '4-2-3-1',
    homeTactics: { press: 'Yüksek', tempo: 'Yüksek', approach: 'Kanatlar' },
    awayTactics: { press: 'Düşük', tempo: 'Düşük', approach: 'Merkez' } });
  input.userHome = Boolean(fixture % 2);
  for (const team of [input.user, input.opponent]) {
    for (const [index, player] of team.players.entries()) {
      const high = (index + fixture) % 2 === 0;
      player.pace = high ? 95 : 30;
      player.acceleration = high ? 30 : 95;
      player.stamina = high ? 90 : 35;
      player.fitness = high ? 100 : 55;
    }
  }
  return input;
}

function assertMatchEvents(sim, input) {
  const roster = new Map([...input.user.players.map(player => [player.id, 'user']), ...input.opponent.players.map(player => [player.id, 'opponent'])]);
  for (const event of sim.events.filter(event => event.type === 'pass' && event.toId != null)) {
    assert.equal(roster.get(event.fromId), event.teamId);
    assert.equal(roster.get(event.toId), event.teamId);
  }
  assert.equal(sim.events.filter(event => event.type === 'half').length, 1);
  assert.equal(sim.events.filter(event => event.type === 'end').length, 1);
  for (const team of sim.teams) assert.equal(sim.match.score[team.id], sim.events.filter(event => event.type === 'goal' && event.teamId === team.id).length);
}

test('V2 whole-match invariants hold with mixed formations, extreme attributes, tactics and both home sides', async () => {
  const api = await loadNativeLab(['createCareerLabInput', 'createCareerSimulation', 'stepSimulation', 'readSimulation', 'resumeSimulation']);
  const data = loadLab().api.MATCH_SIM_DATA;
  for (let fixture = 0; fixture < 12; fixture++) {
    const input = stressInput(api, fixture);
    exerciseFullMatch(api, data, input);
  }
});

function exerciseFullMatch(api, data, input) {
  const sim = api.createCareerSimulation(input);
  const initialDirections = sim.teams.map(team => team.direction);
  while (sim.match.phase !== 'ended') {
    if (sim.paused) { assert.equal(sim.referee.stoppage.kind, 'injury'); api.resumeSimulation(sim); }
    assert.ok(sim.tick < sim.clock.totalTicks * 2, 'match must finish without deadlock');
    api.stepSimulation(sim);
    assertLiveState(sim, data.pitch);
  }
  assert.equal(sim.matchTime, data.match.fullSeconds);
  assert.deepEqual(sim.teams.map(team => team.direction), initialDirections.map(direction => -direction));
  assertMatchEvents(sim, input);
  const finished = api.readSimulation(sim);
  api.stepSimulation(sim);
  assert.deepEqual(api.readSimulation(sim), finished);
}

test('identical teams, attributes and seeds exercise both home assignments independently', async () => {
  const api = await loadNativeLab(['createCareerLabInput', 'createCareerSimulation', 'stepSimulation', 'readSimulation', 'resumeSimulation']);
  const data = loadLab().api.MATCH_SIM_DATA;
  for (const fixture of [0, 3]) {
    const input = stressInput(api, fixture);
    for (const userHome of [true, false]) exerciseFullMatch(api, data, { ...input, userHome });
  }
});
