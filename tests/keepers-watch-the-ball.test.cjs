const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { playFirstHalf } = require('../tools/body-report/career-half.cjs');
const { createWatchers } = require('../tools/watch-report/facing.cjs');
const { createShotRecorder } = require('../tools/watch-report/recorded-shots.cjs');
const { openWatcherView } = require('../tools/watch-report/drawn-watchers.cjs');
const { summarizeDrawnLooks, summarizeDrawnShots, summarizeLooks, summarizeSaves, summarizeShots } = require('../tools/watch-report/summary.cjs');

/* The keepers and defenders of two career matches that nobody steers, in the engine and as a phone draws them: they watch the ball, a
   keeper has it in front of him when it is struck, and what he saves it with is at the ball. `npm run sim:watch-report` measures more. */
const VIEW = path.join(__dirname, '..'), FIXTURES = [43, 46], STRETCH = { from: 30, to: 70 };
const TURNED_AWAY_PERCENT = 3, STANDING_AWAY_PERCENT = 3, LARGEST_NECK_DEGREES = 80;

const watched = (async () => {
  const halves = [], drawn = await openWatcherView(VIEW);
  for (const fixture of FIXTURES) {
    const watchers = createWatchers(), recorder = createShotRecorder(fixture), stretch = [];
    playFirstHalf({ fixture, view: VIEW }, (simulation, api) => {
      watchers.observe(simulation);
      recorder.observe(simulation, api);
      if (simulation.time >= STRETCH.from && simulation.time < STRETCH.to) stretch.push(JSON.parse(JSON.stringify(api.captureSimulationFrame(simulation))));
    });
    halves.push({ kept: watchers.kept, shots: watchers.shots, drawnShots: recorder.shots.map(shot => drawn.readShot(shot)), looks: drawn.readStretch(stretch) });
  }
  return { of: role => halves.flatMap(({ kept }) => kept[role]), all: name => halves.flatMap(half => half[name]) };
})();

test('a keeper has the ball in front of him while the others are near his goal, and when they shoot', async () => {
  const { of, all } = await watched, keeper = summarizeLooks(of('keeper')), shots = summarizeShots(all('shots'));
  assert.ok(keeper.looks > 500 && shots.shots >= 5, `${keeper.looks} looks and ${shots.shots} shots`);
  assert.ok(keeper.over90Percent < TURNED_AWAY_PERCENT, `turned away for ${keeper.over90Percent} % of the time`);
  assert.equal(shots.over45, 0);
});

test('a defender who stands does not have his back to it', async () => {
  const { of } = await watched;
  for (const role of ['marker', 'near']) {
    const { looks, standingOver90Percent } = summarizeLooks(of(role));
    assert.ok(looks > 500 && standingOver90Percent < STANDING_AWAY_PERCENT, `${role}: ${standingOver90Percent} %`);
  }
});

test('the keeper on the picture faces the shot, and his glove or his boot is at the ball when he saves it', async () => {
  const { all } = await watched, shots = summarizeDrawnShots(all('drawnShots')), saves = summarizeSaves(all('drawnShots'));
  assert.equal(shots.chestOver90, 0);
  assert.ok(saves.saves >= 3, `${saves.saves} saves`);
  assert.equal(saves.touching, saves.saves, `the largest gap is ${saves.largestGapMetres} m`);
});

test('a neck is never turned further than a man\'s', async () => {
  const { all } = await watched, looks = all('looks'), { standingChestOver90Percent } = summarizeDrawnLooks(looks), farthest = looks.reduce((most, { neck }) => Math.max(most, neck), 0);
  assert.ok(farthest < LARGEST_NECK_DEGREES, `${farthest.toFixed(0)} degrees`);
  assert.ok(standingChestOver90Percent < STANDING_AWAY_PERCENT);
});
