const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { loadGame, gameSources } = require('./support/game.cjs');

test('live clock advances, pauses and resumes V2 career', () => {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch();resumeLive()');
  const before = game.run('matchSecond()');
  game.run('advanceLive(3)');
  assert.ok(game.run('matchSecond()') > before);
  game.run('pauseLive()');
  const paused = game.run('matchSecond()');
  game.run('advanceLive(5)');
  assert.equal(game.run('matchSecond()'), paused);
  game.run('resumeLive();advanceLive(3)');
  assert.ok(game.run('matchSecond()') > paused);
});

test('production page does not eagerly load the historical drawing clock or adapter', () => {
  const html = readFileSync('src/index.html', 'utf8');
  assert.doesNotMatch(html, /src="[^"]*(match3d-live-clock|match-view-adapter)\.js"/);
});

test('the production module graph excludes the historical engine, including the fixture', () => {
  const files = gameSources({}).map(source => source.file);
  assert.ok(files.includes('core/match/historical-save.js'));
  for (const file of files) assert.doesNotMatch(file, /(?:pitch-v73[1]?|match-minute|legacy-live-clock|legacy-career-match|legacy-match-events|historical-match-fixture)\.js$/);
});

test('a V1 active career is preserved but cannot enter the retired engine', () => {
  const raw = readFileSync('tests/fixtures/saves/generated/mid-match.json','utf8');
  const original = JSON.parse(raw);
  const current = loadGame({quiet:true,storage:new Map([['msv4',raw]])});
  assert.equal(current.run('M'), null);
  assert.match(current.html(), /Eski maç kaydı/);
  assert.ok(current.html().includes('exportCareer'));
  assert.equal(current.run('typeof tick'), 'undefined');
  current.run('restoreActiveMatch();startMatch();save()');
  const saved = JSON.parse(current.storage.get('msv4'));
  assert.deepEqual(saved.activeMatchV71, original.activeMatchV71);
  assert.deepEqual(saved.players, current.json('S.players'));
  assert.equal(saved.fixture, original.fixture);
});

for (const player of [false,true]) test(`production V2 continues and restores without the historical runtime (${player ? 'player' : 'manager'})`, () => {
  const game = loadGame({quiet:true});
  game.run(`S=fresh();init();S.matchSalt=73;startMatch();advanceExperimentalSeconds(45);pauseLive();setCareerControl(M,${player},()=>({}));save()`);
  const state = game.json('[M.simulation.tick,M.simulation.rngState,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball.position]');
  const restored = loadGame({quiet:true,storage:game.storage});
  assert.deepEqual(restored.json('[M.simulation.tick,M.simulation.rngState,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball.position]'), state);
  assert.ok(restored.run('M.experimental'));
  assert.equal(restored.run('typeof historicalMatchRuntime'),'undefined');
  restored.run('setMatchView("2d");setMatchView("3d");resumeLive();advanceLive(1)');
  assert.ok(restored.run('M.simulation.tick') > state[0]);
});

test('completed historical career records retain past results and start the next fixture with V2', () => {
  const raw = readFileSync('tests/fixtures/saves/legacy/v7.9.7.json','utf8');
  const history = JSON.parse(raw);
  const current = loadGame({quiet:true,storage:new Map([['msv4',raw]])});
  assert.equal(current.run('M'),null);
  assert.equal(current.run('S.fixture'),history.fixture);
  assert.deepEqual(current.json('S.results.map(r=>[r.hg,r.ag])'),history.results.map(r=>[r.hg,r.ag]));
  current.run('startMatch()');
  assert.equal(current.run('M.experimental'),true);
  assert.equal(current.run('S.fixture'),history.fixture);
});
