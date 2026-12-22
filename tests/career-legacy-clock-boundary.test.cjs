const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { loadGame } = require('./support/game.cjs');

test('common career clock reaches the historical clock through one boundary', () => {
  const source = readFileSync('src/core/engine/live-match.js', 'utf8');
  assert.doesNotMatch(source, /from ['"]\.\/(pitch-v73[1]?|match-minute)\.js['"]/);
  assert.match(source, /from ['"]\.\/legacy-live-clock\.js['"]/);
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
  assert.match(source, /from ['"][^'"]*\/legacy-career-match\.js['"]/);
});
