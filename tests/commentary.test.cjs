// Commentary lines read as Turkish sentences: nothing undefined or null leaks into them, and a match
// does not repeat one sentence per event type.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { playCurrentMatch } = require('./support/current-match.cjs');

const FIXTURES = [0, 1, 2, 5], played = {};

function commentaryLines(fixture) {
  if (played[fixture]) return played[fixture];
  const h = loadGame({quiet:true}); h.run(`S=fresh();init();S.fixture=${fixture};S.matchDurationMinutes=3;startMatch();resumeLive()`); playCurrentMatch(h);
  return played[fixture] = [...h.run('M.events.flatMap(e=>[e.text,presentationEvent(e).text]).filter(Boolean)')];
}

for (const fixture of FIXTURES) {
  test(`fixture ${fixture}: every commentary line is a complete sentence`, () => {
    const broken = commentaryLines(fixture).filter(t => /undefined|null|NaN|\[object/.test(t));
    assert.equal(broken.length, 0, broken.slice(0, 3).join(' | '));
  });
}

// Over several matches: in one of them the share moves two points either way with nothing but the course of play.
test('the most common sentence, names masked, is a small part of the commentary', () => {
  const masked = FIXTURES.flatMap(commentaryLines).map(t => t.replace(/^\d+['’]\s*/, '').replace(/[A-ZÇĞİÖŞÜ][\wçğıöşü]*/g, 'X'));
  const counts = {}; for (const m of masked) counts[m] = (counts[m] || 0) + 1;
  const top = Math.max(...Object.values(counts));
  assert.ok(top / masked.length < 0.12, 'most common sentence ' + (100 * top / masked.length).toFixed(1) + '%');
});
