const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { loadGame, gameSources } = require('./support/game.cjs');

test('common career clock reaches the historical clock through one boundary', () => {
  const source = readFileSync('src/core/engine/live-match.js', 'utf8');
  assert.doesNotMatch(source, /from ['"]\.\/(pitch-v73[1]?|match-minute)\.js['"]/);
  assert.match(source, /from ['"]\.\/historical-match-runtime\.js['"]/);
});

for (const experimental of [true, false]) test(`clock still advances, pauses and resumes ${experimental ? 'V2' : 'historical'} career`, () => {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;${experimental ? 'startMatch()' : 'startLegacyMatch()'};resumeLive()`);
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

test('manager screen does not import historical engine implementation directly', () => {
  const source = readFileSync('src/modes/manager/app.js', 'utf8');
  assert.doesNotMatch(source, /from ['"][^'"]*\/(pitch-v73[1]?|match-minute)\.js['"]/);
  assert.match(source, /from ['"][^'"]*\/historical-match-runtime\.js['"]/);
});

test('shared match event and commentary no longer directly import the historical pitch', () => {
  const source = readFileSync('src/core/engine/match-support.js', 'utf8');
  assert.doesNotMatch(source, /from ['"]\.\/(pitch-v73[1]?|match-minute)\.js['"]/);
  assert.doesNotMatch(source, /export function (recordMatchFoul|recordMatchCard|tacticalEffects)\(/);
});

test('production page does not eagerly load the historical drawing clock or adapter', () => {
  const html = readFileSync('src/index.html', 'utf8');
  assert.doesNotMatch(html, /src="[^"]*(match3d-live-clock|match-view-adapter)\.js"/);
});

test('the production module graph excludes the historical engine, including the fixture', () => {
  const files = gameSources({ historical: false }).map(source => source.file);
  assert.ok(files.includes('core/engine/historical-match-runtime.js'));
  for (const file of files) assert.doesNotMatch(file, /(?:pitch-v73[1]?|match-minute|legacy-live-clock|legacy-career-match|legacy-match-events|historical-match-fixture)\.js$/);
});

test('a V1 active career is preserved but cannot enter the retired engine', () => {
  const old = loadGame({ quiet: true });
  old.run('S=fresh();init();S.matchSalt=73;startLegacyMatch();advanceLive(2);pauseLive();save()');
  const original = JSON.parse(old.storage.get('msv4'));
  const current = loadGame({quiet:true, historical:false, storage:old.storage});
  assert.equal(current.run('M'), null);
  assert.match(current.html(), /Eski maç kaydı/);
  assert.ok(current.html().includes('exportCareer'));
  assert.equal(current.run('typeof tick'), 'undefined');
  current.run('restoreActiveMatch();startMatch();startLegacyMatch();save()');
  const saved = JSON.parse(current.storage.get('msv4'));
  assert.deepEqual(saved.activeMatchV71, original.activeMatchV71);
  assert.deepEqual(saved.players, original.players);
  assert.equal(saved.fixture, original.fixture);
});

for (const player of [false,true]) test(`production V2 continues and restores without the historical runtime (${player ? 'player' : 'manager'})`, () => {
  const game = loadGame({quiet:true, historical:false});
  game.run(`S=fresh();init();S.matchSalt=73;startMatch();advanceExperimentalSeconds(45);pauseLive();setCareerControl(M,${player},()=>({}));save()`);
  const state = game.json('[M.simulation.tick,M.simulation.rngState,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball.position]');
  const restored = loadGame({quiet:true,historical:false,storage:game.storage});
  assert.deepEqual(restored.json('[M.simulation.tick,M.simulation.rngState,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball.position]'), state);
  assert.ok(restored.run('M.experimental'));
  assert.equal(restored.run('historicalMatchRuntime'),null);
  restored.run('setMatchView("2d");setMatchView("3d");resumeLive();advanceLive(1)');
  assert.ok(restored.run('M.simulation.tick') > state[0]);
});

test('completed historical career records retain past results and start the next fixture with V2', () => {
  const old = loadGame({quiet:true});
  old.run('S=fresh();init();S.matchSalt=73;startLegacyMatch();finalizeMatch();finishMatch();save()');
  const history = old.json('[S.results,S.fixture,S.table,S.players]');
  const current = loadGame({quiet:true,historical:false,storage:old.storage});
  assert.equal(current.run('M'),null);
  assert.deepEqual(current.json('[S.results,S.fixture,S.table,S.players]'),history);
  current.run('startMatch()');
  assert.equal(current.run('M.experimental'),true);
  assert.equal(current.run('S.fixture'),history[1]);
});
