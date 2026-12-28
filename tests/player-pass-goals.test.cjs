/* The player's own passes in career matches, played with the real button and the thumb on a man he sees on the phone (tools/pass-report):
   they go to the man he shows, and stay with the team when the way is free. 0.44.0 sent 73 % of them to him and kept 59 % of the free ones. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');
const { summarize } = require('../tools/pass-report/summary.cjs');
const measured = require('../docs/measurements/player-passes-after.json');

// None of these matches was used to tune the pass. A few of them leave more to chance than the long measurement, which is asked for the goals themselves.
const FIRST_FIXTURE = 200, FIXTURES = 8, KINDS = ['pass', 'idle'], CHANCE = 5, LAST_TUNED_FIXTURE = 23;
const GOALS = { toTheMan: 95, keptWhenFree: 85, passes: 1500 }, NEAR_AND_FREE = 'open, under 20 m';
const PLAY_HALF = path.join(__dirname, '../tools/pass-report/play-half.cjs'), LARGEST_OUTPUT = 1e8, MODULES = ['--experimental-vm-modules', '--disable-warning=ExperimentalWarning'], VIEW = path.join(__dirname, '..');

async function passesOf(fixture) {
  const { stdout } = await promisify(execFile)(process.execPath, [...MODULES, PLAY_HALF, JSON.stringify({ fixture, view: VIEW, played: VIEW, kinds: KINDS })], { maxBuffer: LARGEST_OUTPUT });
  return JSON.parse(stdout);
}

async function passesOfAll() {
  const waiting = Array.from({ length: FIXTURES }, (_, index) => FIRST_FIXTURE + index), passes = [];
  await Promise.all(Array.from({ length: os.availableParallelism() }, async () => { while (waiting.length > 0) passes.push(...await passesOf(waiting.shift())); }));
  return passes;
}

test('in matches nobody tuned the pass on, it goes to the man he shows and stays with the team when the way is free', async () => {
  const { all, lane, kind } = summarize(await passesOfAll()), own = all['the player'];
  assert.ok(own.passes >= 500, `${own.passes} passes`);
  assert.ok(own['to the one he shows %'] >= GOALS.toTheMan - CHANCE, `${own['to the one he shows %']} % to the man he shows`);
  assert.ok(lane[NEAR_AND_FREE]['kept %'] >= GOALS.keptWhenFree - CHANCE, `${lane[NEAR_AND_FREE]['kept %']} % of the free ones kept`);
  assert.ok(lane.closed['kept %'] < lane[NEAR_AND_FREE]['kept %'] - CHANCE, 'one down a closed way can still be cut out');
  assert.ok(kind.idle['kept %'] >= GOALS.keptWhenFree - CHANCE, `${kind.idle['kept %']} % kept with the stick at rest`);
});

test('the long measurement in the documents reaches the goals set for the pass', () => {
  const own = measured.all['the player'];
  assert.ok(measured.first > LAST_TUNED_FIXTURE && own.passes >= GOALS.passes);
  for (const phone of ['upright', 'sideways']) assert.ok(measured.phone[phone]['to the one he shows %'] >= GOALS.toTheMan, `${phone}: ${measured.phone[phone]['to the one he shows %']} %`);
  assert.ok(measured.lane[NEAR_AND_FREE]['kept %'] >= GOALS.keptWhenFree);
});
