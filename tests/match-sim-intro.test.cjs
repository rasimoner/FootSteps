const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScene } = require('./support/simulation-scene.cjs');
const { loadGame } = require('./support/game.cjs');

test('normal and special intros have bounded sequences followed by real kickoff', async () => {
  const { matchIntroBeat, matchIntroKind } = await loadScene();
  assert.equal(matchIntroKind({ home: 'Anadolu Hisarı', away: 'Ormanlı Spor' }), 'league');
  assert.equal(matchIntroKind({ home: 'Anadolu Hisarı', away: 'Boğaz Yıldızı' }), 'derby');
  assert.equal(matchIntroKind({ home: 'Ormanlı Spor', away: 'Anadolu Hisarı', competitionStage: 'final' }), 'final');
  assert.deepEqual(beats(matchIntroBeat, 'league'), ['tunnel', 'lineup', 'kickoff']);
  assert.deepEqual(beats(matchIntroBeat, 'derby'), ['exterior', 'tunnel', 'handshake', 'lineup', 'kickoff']);
  assert.deepEqual(beats(matchIntroBeat, 'final'), beats(matchIntroBeat, 'derby'));
  assert.equal(matchIntroBeat(8.5, 'final'), null);
});

function beats(sample, kind) {
  return [...new Set(Array.from({ length: 85 }, (_, index) => sample(index / 10, kind)?.name).filter(Boolean))];
}

test('a stalled frame pauses the opening instead of swallowing a beat; a fluent one keeps real time', async () => {
  const { introClock, matchIntroBeat } = await loadScene(), stalled = introClock(), shown = new Set();
  for (let now = 0, beat; (beat = matchIntroBeat(stalled(now), 'derby')); now += 1800) shown.add(beat.name);
  assert.deepEqual([...shown], ['exterior', 'tunnel', 'handshake', 'lineup', 'kickoff']);
  const fluent = introClock();
  for (let frame = 0; frame < 60; frame++) fluent(1000 + frame * 50);
  assert.ok(Math.abs(fluent(4000) - 3) < 1e-9);
});

test('an intro holds the live simulation and skips back without accumulating elapsed time', () => {
  const game = loadGame({ quiet: true });
  game.ctx.requestAnimationFrame = () => 1;
  game.ctx.performance = { now: () => 0 };
  game.run('S=fresh();init();startMatch();resumeLive();liveFrameStep(0)');
  const frozen = game.json('snapshotSimulation(M.simulation)');
  game.run('presentation.simulation3d={blocksLive:()=>true,paint(){}};liveFrameStep(7000)');
  assert.deepEqual(game.json('snapshotSimulation(M.simulation)'), frozen);
  game.run('presentation.simulation3d.blocksLive=()=>false;liveFrameStep(8000)');
  assert.deepEqual(game.json('snapshotSimulation(M.simulation)'), frozen);
  game.run('liveFrameStep(8101)');
  assert.ok(game.run('M.simulation.tick') > frozen.state.tick);
});

test('tunnel uses the actual lineups, with the captain ahead; player posing cannot touch the source frame', async () => {
  const { introActors, introRosters } = await loadScene();
  const players = [['one','user'],['two','user'],['three','opponent'],['four','opponent']]
    .map(([id,teamId],index) => ({ id, teamId, slot: 'ST', number: index + 2,
      position: { x: index, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 } }));
  const frame = { players }, baseline = structuredClone(frame);
  const teams = introRosters(frame, { userHome: true, captain: 'two' });
  const beat = { name: 'tunnel', progress: .5 };
  const staged = introActors(teams, beat);
  assert.equal(teams.home[0].id, 'two');
  assert.ok(staged.find(p => p.id === 'two').position.z < staged.find(p => p.id === 'one').position.z);
  assert.deepEqual(staged.map(p => p.id).sort(), players.map(p => p.id).sort());
  assert.deepEqual(frame, baseline);
});

test('lineup cards sort numerically without changing the captain-first acting order', async () => {
  const { introLineupNumbers } = await loadScene();
  const lineup = [{ number: 10 }, { number: '2' }, { number: 1 }];
  assert.deepEqual(introLineupNumbers(lineup).map(player => Number(player.number)), [1, 2, 10]);
  assert.equal(lineup[0].number, 10);
});

test('opening kickoff uses the actual ready formation without stepping the engine', () => {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch();resumeLive()');
  const initial = game.json('snapshotSimulation(M.simulation)');
  assert.equal(game.run('prepareExperimentalOpening(M)'), true);
  const ready = game.json('snapshotSimulation(M.simulation)');
  assert.equal(ready.state.tick, initial.state.tick);
  assert.equal(ready.state.matchTime, initial.state.matchTime);
  assert.equal(ready.state.rngState, initial.state.rngState);
  assert.ok(game.run('M.simulation.teams.every(t=>t.players.every(p=>p.position.x===p.target.x && p.position.y===p.target.y && !p.velocity.x && !p.velocity.y))'));
  assert.equal(game.run('M.simulationPlayback.frame.phase'), 'kickoff');
  assert.ok(game.run('M.simulationPlayback.frame.players.every(p=>M.simulation.teams.flatMap(t=>t.players).some(s=>p.id===s.id && p.position.x===s.position.x && p.position.y===s.position.y))'));
  assert.equal(game.run('M.simulationPlayback.previousFrame'), null);
  game.run('advanceExperimentalSeconds(3)');
  assert.equal(game.run('prepareExperimentalOpening(M)'), false);
});

test('tunnel camera still follows the home captain at the pitch reveal', async () => {
  const { introActors, introCamera } = await loadScene();
  const players = { home: [{ id: 'captain' }], away: [] };
  for (const progress of [.02, .5, .98]) {
    const beat = { name: 'tunnel', progress };
    const [captain] = introActors(players, beat);
    const { eye, look } = introCamera(beat, 390 / 844);
    assert.ok(eye.z > captain.position.z && look.z < captain.position.z);
    assert.ok(eye.y < 2.35, 'camera stays at shoulder height, not above every player');
    assert.ok(Math.abs(captain.position.x - look.x) < .5);
  }
});

test('the derby establishes arrival outside the stadium at pedestrian height', async () => {
  const { introCamera } = await loadScene();
  const { eye, look } = introCamera({ name: 'exterior', progress: .6 }, 390 / 844);
  assert.ok(eye.y < 4 && eye.z > look.z && look.z > 42);
});

test('arrival has a mix of close and mid-distance supporters walking at a grounded pace', async () => {
  const { introArrivalWalker } = await loadScene();
  const first = introArrivalWalker(0, 0), last = introArrivalWalker(0, 1);
  assert.ok(last.seconds > first.seconds && last.z < first.z);
  const clothing = new Set(Array.from({ length: 7 }, (_, index) => introArrivalWalker(index, 0).outfit));
  assert.ok(clothing.size >= 3);
});

test('the fuller entrance stays clear between supporters throughout the walk', async () => {
  const { introArrivalWalker } = await loadScene();
  for (const progress of [0, .25, .5, .75, 1]) {
    const walkers = Array.from({ length: 14 }, (_, index) => introArrivalWalker(index, progress));
    for (const [index, a] of walkers.entries()) {
      for (const b of walkers.slice(index + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1);
    }
  }
});
