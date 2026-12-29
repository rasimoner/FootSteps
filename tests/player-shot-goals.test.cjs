/* The player's own shots in career matches, taken with the real button and the thumb on the goal (tools/aim-report): they go where he
   points, and they are goals about as often as their chances say. 0.43.0 sent a third of them past the posts and scored on 30 %. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { summarizeAim } = require('../tools/aim-report/summary.cjs');
const measured = require('../docs/measurements/shot-aim-after.json');

// None of these matches was used to tune the shot. Three dozen of them still leave much to chance, hence the wide band; the narrow one is asked of the long measurement below.
const FIRST_FIXTURE = 200, FIXTURES = 36, FEW_SHOTS_BAND = [60, 150], BAND = [80, 120];
const PLAY_HALF = path.join(__dirname, '../tools/aim-report/play-half.cjs'), LARGEST_OUTPUT = 1e8, MODULES = ['--experimental-vm-modules', '--disable-warning=ExperimentalWarning'];
const within = (value, [least, most]) => value >= least && value <= most;

async function shotsOf(fixture) {
  const { stdout } = await promisify(execFile)(process.execPath, [...MODULES, PLAY_HALF, JSON.stringify({ fixture, view: path.join(__dirname, '..') })], { maxBuffer: LARGEST_OUTPUT });
  return JSON.parse(stdout);
}

async function shotsOfAll() {
  const waiting = Array.from({ length: FIXTURES }, (_, index) => FIRST_FIXTURE + index), shots = [];
  await Promise.all(Array.from({ length: os.availableParallelism() }, async () => { while (waiting.length > 0) shots.push(...await shotsOf(waiting.shift())); }));
  return shots;
}

test('in matches nobody tuned the shot on, a thumb on the goal sends the ball between the posts and scores as the chances say', async () => {
  const { all } = summarizeAim(await shotsOfAll()), aimed = all['thumb on the goal'];
  assert.ok(aimed.shots >= 600, `${aimed.shots} shots`);
  assert.ok(aimed['aimed between the posts %'] >= 95, `${aimed['aimed between the posts %']} % between the posts`);
  assert.ok(within(aimed['goals / xG %'], FEW_SHOTS_BAND), `${aimed.goals} goals from ${aimed.xG} expected`);
});

test('the long measurement in the documents reaches the goals set for the shot', () => {
  const aimed = measured.all['thumb on the goal'];
  assert.ok(measured.first >= 100, 'matches 0 to 95 were used to tune it');
  assert.ok(aimed.shots >= 600);
  assert.ok(aimed['aimed between the posts %'] >= 95);
  assert.ok(within(aimed['goals / xG %'], BAND));
});
