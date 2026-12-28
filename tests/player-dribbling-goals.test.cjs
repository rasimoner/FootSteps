/* The long measurement of the player's dribbling in the documents reaches the goals set for it, on matches none of the numbers was tuned
   with. The tests of each rule (sharp-turn, first-touch, moves-on-the-run) ask the same of a few matches every time. */
const test = require('node:test');
const assert = require('node:assert/strict');
const measured = require('../docs/measurements/player-dribbling-after.json');
const { running } = require('../src/data/match-sim-skills.json');

const LAST_TUNED_FIXTURE = 419, GOALS = { '090': { seconds: 0.6, turns: 100 }, 180: { seconds: 1.1, turns: 50 } }, LONGEST_SLIDE_SECONDS = 0.2;
const MOVE_GOALS = { past: 65, ahead: 25 }, WRONG_MOMENTS = ['early', 'late'];

test('he is nearly as fast again the new way within the time set, and does not slide the old way meanwhile', () => {
  assert.ok(measured.first > LAST_TUNED_FIXTURE);
  for (const [degrees, { seconds, turns }] of Object.entries(GOALS)) {
    const row = measured['both paces'][degrees];
    assert.ok(row['kept 2 s'] >= turns, `${row['kept 2 s']} turns of ${degrees}`);
    assert.ok(row['70% again s'] < seconds, `${degrees}: ${row['70% again s']} s`);
    assert.ok(row['slides, worst tenth'] <= LONGEST_SLIDE_SECONDS, `${degrees}: slides for ${row['slides, worst tenth']} s`);
  }
});

test('every move gets him past the man in time, and far less often at the wrong moment', () => {
  const rows = measured['moves in time and not'];
  for (const kind of Object.keys(running.moves)) {
    const inTime = rows[`${kind} in time`];
    assert.ok(inTime['past him %'] >= MOVE_GOALS.past, `${kind}: ${inTime['past him %']} %`);
    assert.ok(inTime['past him %'] - rows[`${kind} late`]['past him %'] >= MOVE_GOALS.ahead, `${kind} too late: ${rows[`${kind} late`]['past him %']} %`);
    for (const moment of WRONG_MOMENTS) assert.ok(rows[`${kind} ${moment}`]['lost %'] > inTime['lost %'], `${kind} ${moment}: lost in ${rows[`${kind} ${moment}`]['lost %']} %`);
  }
});
