const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { recordStretch } = require('../tools/foot-report/match-stretch.cjs');
const { STRETCHES, SECONDS } = require('../tools/twitch-report/stretches.cjs');
const { readTwice } = require('../tools/twitch-report/stretch-twitches.cjs');
const { readTwitches } = require('../tools/twitch-report/twitches.cjs');
const { playbackRates } = require('../src/data/match-duration.json');

/* A foot or a knee does not leap for one picture and go on as before: not that of the man with the ball, which is what one looks at
   in the close camera and in the goal replay, and not anybody else's. */
const VIEW = path.join(__dirname, '..'), MOST_A_SECOND = { carrier: { foot: 0.5, knee: 1 }, others: { foot: 0.2, knee: 0.6 } }, FARTHEST_CENTIMETRES = 15;
// A match is mostly watched with the button 1×, and a picture of it then shows more of the way. 0.50.1 comes to 4 and 6.4, and 0.65 and 2.3.
const MOST_A_SECOND_AT_1X = { carrier: { foot: 1.1, knee: 2 }, others: { foot: 0.3, knee: 0.8 } };

for (const [name, stretches] of Object.entries(STRETCHES)) test(`${name} stretches: no leg twitches, live or in the goal replay`, async () => {
  const { live, again } = await readTwice(await record(stretches), { view: VIEW });
  for (const [where, summary] of Object.entries({ live, 'in the goal replay': again })) {
    assertSteady(summary, where, MOST_A_SECOND);
    for (const [who, { footMostCentimetres }] of Object.entries(summary)) assert.ok(footMostCentimetres <= FARTHEST_CENTIMETRES, `${who} ${where}: a foot leaps ${footMostCentimetres} cm`);
  }
});

test('legs are as steady as they can be at the speed most matches are watched at', async () => {
  const { live, again } = await readTwice(await record(STRETCHES.held), { view: VIEW, speed: playbackRates[1] });
  assertSteady(live, 'live', MOST_A_SECOND_AT_1X);
  assertSteady(again, 'in the goal replay', MOST_A_SECOND);
});

async function record(stretches) {
  const api = await loadStrikeGame();
  return stretches.map(stretch => recordStretch(api, { ...stretch, seconds: SECONDS }));
}

function assertSteady(summary, where, limits) {
  for (const [who, most] of Object.entries(limits)) {
    const { seconds, footPerSecond, kneePerSecond } = summary[who];
    assert.ok(seconds > 30, `${who} ${where}: seen for ${seconds} s`);
    assert.ok(footPerSecond <= most.foot, `${who} ${where}: a foot twitches ${footPerSecond} times a second`);
    assert.ok(kneePerSecond <= most.knee, `${who} ${where}: a knee twitches ${kneePerSecond} times a second`);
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
