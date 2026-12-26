const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLab, loadNativeLab, plain } = require('./support/lab.cjs');

test('current laboratory uses the exact career entry point and seed, not the reference clock', () => {
  const { api } = loadLab();
  const options = { mode: 'career', seed: 731, minutes: 3 };
  const runner = api.createLabSession(options);
  const direct = api.createCareerSimulation(api.createCareerLabInput(options));
  assert.equal(api.usesCareerGameplayRules(direct), true);
  assert.equal(runner.snapshot().simulation.clock.durationSeconds, 180);
  for (let tick = 0; tick < 100; tick++) {
    runner.advance(0.1);
    api.stepSimulation(direct);
  }
  assert.deepEqual(plain(runner.snapshot().simulation), plain(api.readSimulation(direct, { includeEvents: false })));
  assert.deepEqual(plain(runner.snapshot().renderRules), { liveBall: direct.liveBall, workload: { enabled: true } });
  assert.ok(runner.snapshot().simulation.teams[0].players.some(player => player.attributes.fitness < 100));
});

test('current laboratory applies independent live team tactics without restarting; reference stays shared', () => {
  const { api } = loadLab();
  const runner = api.createLabSession({ mode: 'career', seed: 123 });
  runner.advance(1);
  const before = plain(runner.snapshot().simulation);
  runner.setTeamTactics('user', { press: 'Yüksek', mentality: 'Cesur', approach: 'Kanatlar' });
  const after = plain(runner.snapshot().simulation);
  assert.equal(after.teams[0].tactics.press, 'Yüksek');
  assert.equal(after.teams[0].tactics.approach, 'Kanatlar');
  assert.deepEqual(after.teams[1], before.teams[1]);
  assert.deepEqual(after.teams[0].players.map(player => player.position), before.teams[0].players.map(player => player.position));
  assert.equal(after.tick, before.tick);
  runner.reset({ seed: 123 });
  assert.equal(runner.snapshot().simulation.teams[0].tactics.press, 'Yüksek');
  runner.reset({ mode: 'reference' });
  const reference = api.createLabSession({ seed: 123 });
  assert.deepEqual(plain(runner.snapshot().simulation), plain(reference.snapshot().simulation));
  runner.setTactics({ press: 'Düşük', line: 'Geride' });
  assert.ok(runner.snapshot().simulation.teams.every(team => team.tactics.press === 'Düşük'));
});

test('current lab completes a real short career match and counts workload', async () => {
  const api = await loadNativeLab(['createLabSession']);
  const runner = api.createLabSession({ mode: 'career', seed: 731, minutes: 3 });
  runner.completeMatch();
  const snapshot = runner.snapshot();
  assert.equal(snapshot.simulation.match.phase, 'ended');
  assert.equal(snapshot.simulation.matchTime, 5400);
  assert.equal(snapshot.running, false);
  assert.ok(snapshot.simulation.teams.every(team => team.players.some(player => player.workload.distanceMetres > 0)));
});

test('current lab drawing cadence and playback rate preserve the same physical match', () => {
  const { api } = loadLab();
  function play(frameSeconds, frames, speed) {
    const runner = api.createLabSession({ mode: 'career', seed: 508 });
    runner.session.speed = speed;
    for (let frame = 0; frame < frames; frame++) runner.advance(frameSeconds);
    return plain(runner.snapshot());
  }
  const normal = play(1 / 60, 1200, 1);
  for (const result of [play(1 / 15, 300, 1), play(1 / 60, 600, 2), play(1 / 60, 2400, .5)]) {
    assert.deepEqual(result.simulation, normal.simulation);
    assert.deepEqual(result.metrics, normal.metrics);
    assert.deepEqual(result.recentEvents, normal.recentEvents);
  }
});

test('paused current lab referee intervention does not step the match and preserves team isolation', () => {
  const { api } = loadLab();
  const runner = api.createLabSession({ mode: 'career' });
  runner.session.running = false;
  runner.placeBall({ x: 11, y: 22 });
  runner.chooseOwner('opponent');
  runner.advance(10);
  assert.equal(runner.snapshot().simulation.tick, 0);
  assert.deepEqual(plain(runner.snapshot().simulation.ball), { position: { x: 11, y: 22 }, teamId: 'opponent' });
  runner.session.running = true;
  runner.advance(.1);
  assert.equal(runner.snapshot().simulation.tick, 1);
  assert.equal(runner.snapshot().simulation.ball.teamId, 'opponent');
});


test('the current lab finishes after a real injury without inventing a substitute', async () => {
  const api = await loadNativeLab(['createLabSession']);
  const played = seed => {
    const runner = api.createLabSession({ mode: 'career', seed, minutes: 3 });
    runner.completeMatch();
    return runner.snapshot().simulation;
  };
  let hurt = null;
  for (let seed = 1; seed <= 30 && !hurt; seed++) hurt = [played(seed)].find(({ teams }) => teams.some(team => team.players.length < 11));
  assert.ok(hurt, 'somebody is hurt in one of the matches');
  assert.equal(hurt.match.phase, 'ended');
  assert.equal(hurt.matchTime, 5400);
});
