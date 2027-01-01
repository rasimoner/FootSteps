const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { recordStretch } = require('../tools/foot-report/match-stretch.cjs');
const { STRETCHES, SECONDS } = require('../tools/twitch-report/stretches.cjs');
const { readTwice } = require('../tools/twitch-report/stretch-twitches.cjs');
const { readTwitches } = require('../tools/twitch-report/twitches.cjs');

/* A foot or a knee does not leap for one picture and go on as before: not that of the man with the ball, which is what one looks at
   in the close camera and in the goal replay, and not anybody else's. */
const VIEW = path.join(__dirname, '..'), MOST_A_SECOND = { carrier: { foot: 0.5, knee: 1 }, others: { foot: 0.2, knee: 0.6 } }, FARTHEST_CENTIMETRES = 15;

for (const [name, stretches] of Object.entries(STRETCHES)) test(`${name} stretches: no leg twitches, live or in the goal replay`, async () => {
  const api = await loadStrikeGame(), recorded = stretches.map(stretch => recordStretch(api, { ...stretch, seconds: SECONDS })), { live, again } = await readTwice(recorded, { view: VIEW });
  assertSteady(live, 'live');
  assertSteady(again, 'in the goal replay');
});

function assertSteady(summary, where) {
  for (const [who, most] of Object.entries(MOST_A_SECOND)) {
    const { seconds, footPerSecond, kneePerSecond, footMostCentimetres } = summary[who];
    assert.ok(seconds > 30, `${who} ${where}: seen for ${seconds} s`);
    assert.ok(footPerSecond <= most.foot, `${who} ${where}: a foot twitches ${footPerSecond} times a second`);
    assert.ok(kneePerSecond <= most.knee, `${who} ${where}: a knee twitches ${kneePerSecond} times a second`);
    assert.ok(footMostCentimetres <= FARTHEST_CENTIMETRES, `${who} ${where}: a foot leaps ${footMostCentimetres} cm`);
  }
}

// One man whose left foot is at these heights, picture by picture, and who keeps the rest of his legs still.
const pictures = (heights, { runs = true } = {}) => heights.map(y => [{ id: 'a', hasBall: true, runs, joints: { 'Left foot': { x: 0, y, z: 0 } } }]);

test('a leap for one picture is a twitch, and setting off, stopping or turning round is none', () => {
  const twitchesOf = (...given) => readTwitches(pictures(...given)).carrier.foot.length;
  assert.equal(twitchesOf([0, 0.01, 0.11, 0.12, 0.13]), 1);
  assert.equal(twitchesOf([0, 0.1, 0.2, 0.3, 0.4]), 0, 'a foot that is as fast all the time');
  assert.equal(twitchesOf([0, 0, 0, 0.1, 0.2, 0.3]), 0, 'one that sets off');
  assert.equal(twitchesOf([0, 0.1, 0.2, 0.2, 0.2]), 0, 'one that stops');
  assert.equal(twitchesOf([0, 0.1, 0.2, 0.1, 0]), 0, 'one that turns round');
  assert.equal(twitchesOf([0, 0.01, 0.11, 0.12, 0.13], { runs: false }), 0, 'one who slides or falls');
  assert.throws(() => twitchesOf([0, 0.1, NaN, 0.1, 0.2]), /drawn nowhere/);
});
