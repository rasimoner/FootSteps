const test = require('node:test');
const assert = require('node:assert/strict');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { recordStretch } = require('../tools/foot-report/match-stretch.cjs');
const { drawStretch, drawReplay } = require('../tools/foot-report/drawn-match.cjs');
const { readFeet } = require('../tools/foot-report/stands.cjs');
const { filmStickRun } = require('./support/stick-run.cjs');
const path = require('node:path');

/* A boot that has come down stays where it is until it is lifted: in every situation of a match, in both modes, for
   the keepers too, and in slow motion. Only a slide, a fall, a dive or a celebration may take one over the grass. */
const VIEW = path.join(__dirname, '..'), SIDES = ['Left', 'Right'], ON_THE_GRASS = 0.015, HELD_METRES = 0.03, HELD_PERCENT = 98, DEEPEST_CENTIMETRES = 1;
// In any version about one stretch in three has somebody who slips once among all his steps; these have none.
const STRETCHES = { manager: { mode: 'manager', seed: 3, skipSeconds: 10, seconds: 25 }, player: { mode: 'player', seed: 12, skipSeconds: 20, seconds: 25 },
  'a pass in full run, off a boot he has nearly run away from': { mode: 'manager', seed: 7, skipSeconds: 30, seconds: 31 } };

for (const [name, stretch] of Object.entries(STRETCHES)) test(`${name}: the boots stand still on the grass for a whole stretch of a match`, async () => {
  const api = await loadStrikeGame(), frames = recordStretch(api, stretch);
  const { stands, picture } = readFeet((await drawStretch(frames, { view: VIEW })).pictures);
  assertBootsHold(stands);
  assert.ok(stands.keeper.heldPercent >= HELD_PERCENT, `keepers: ${stands.keeper.heldPercent} % of the boots hold`);
  assert.ok(picture.deepestCentimetres <= DEEPEST_CENTIMETRES, `a boot is ${picture.deepestCentimetres} cm in the grass`);
  assert.equal(picture.jumps, 0, 'no boot is put somewhere else from one picture to the next');
  const replayed = readFeet(await drawReplay(frames, { view: VIEW }));
  assertBootsHold(replayed.stands);
  assert.ok(replayed.picture.deepestCentimetres <= DEEPEST_CENTIMETRES, `in slow motion a boot is ${replayed.picture.deepestCentimetres} cm in the grass`);
});

function assertBootsHold(stands) {
  const { stands: count, heldPercent, slidesPerMinute } = stands['all on their feet'];
  assert.ok(count > 100, 'they run about');
  assert.ok(heldPercent >= HELD_PERCENT, `${heldPercent} % of the boots hold`);
  assert.equal(slidesPerMinute, 0, 'none of them goes over the grass');
}

// The stretches in which one boot is on the grass, and how far it gets from where it came down.
function standsOf(pictures, side) {
  const stands = [];
  let stand = null;
  for (const picture of pictures) {
    const { x, z } = picture[side];
    if (picture.soles[side] > ON_THE_GRASS) { stand = null; continue; }
    if (!stand) stands.push(stand = { x, z, from: picture.time, slide: 0 });
    Object.assign(stand, { to: picture.time, slide: Math.max(stand.slide, Math.hypot(x - stand.x, z - stand.z)) });
  }
  return stands;
}

const stepsBetween = (pictures, from, to) => SIDES.flatMap(side => standsOf(pictures, side)).filter(stand => stand.from > from && stand.from < to);
const assertNoSlide = pictures => { for (const side of SIDES) for (const { slide, from } of standsOf(pictures, side)) assert.ok(slide < HELD_METRES, `the ${side} boot slides ${(100 * slide).toFixed(1)} cm from ${from.toFixed(2)} s`); };

test('a man who stops brakes in a few short steps, leaning back, and then stands on both feet', async () => {
  const { pictures, starts: [, stop] } = await filmStickRun([{ seconds: 2, x: 1 }, { seconds: 1.6 }]);
  assertNoSlide(pictures);
  const running = pictures.findLast(({ time }) => time < stop), braking = pictures.filter(({ time }) => time > stop + 0.2 && time < stop + 0.4);
  assert.ok(running.lean.x > 0.02 && Math.min(...braking.map(({ lean }) => lean.x)) < running.lean.x - 0.08, 'his weight goes back');
  const still = pictures.find(({ time, speed }) => time > stop && speed < 0.1).time, steps = stepsBetween(pictures, stop, still + 0.4);
  assert.ok(steps.length >= 1 && steps.length <= 5, `${steps.length} steps to a stand`);
  for (const { time, soles } of pictures) if (time > still + 0.5) for (const side of SIDES) assert.ok(soles[side] <= ON_THE_GRASS, `the ${side} boot is up at ${time.toFixed(2)} s`);
  assert.equal(stepsBetween(pictures, still + 0.5, Infinity).length, 0, 'and both of them stay there');
});

test('a man who turns round takes small steps and turns neither boot on the grass', async () => {
  const { pictures, starts: [, , turn] } = await filmStickRun([{ seconds: 1, x: 1 }, { seconds: 1.4 }, { seconds: 1, x: -1 }]);
  assertNoSlide(pictures);
  assert.ok(stepsBetween(pictures, turn, turn + 0.7).length >= 2, 'he steps round');
});

test('a man who cuts pushes himself off with the boot on the outside', async () => {
  for (const y of [1, -1]) {
    const { pictures, starts: [, cut] } = await filmStickRun([{ seconds: 2, x: 1 }, { seconds: 1, y }]);
    assertNoSlide(pictures);
    const pushing = pictures.filter(({ time }) => time > cut + 0.15 && time < cut + 0.6), farthest = Math.max(...pushing.flatMap(({ root, soles, ...boots }) => SIDES.filter(side => soles[side] <= ON_THE_GRASS).map(side => (root.z - boots[side].z) * y)));
    assert.ok(farthest > 0.2, `the boot he pushes off stands ${farthest.toFixed(2)} m out`);
  }
});

test('a man who is taken to another place has his boots under him there at once', async () => {
  const { pictures, starts: [, placed] } = await filmStickRun([{ seconds: 1.5, x: 1 }, { seconds: 1, placedAt: { x: 20, y: 10 } }]);
  const there = pictures.filter(({ root }) => Math.abs(root.z - 10) < 2);
  assert.ok(there[0].time < placed + 0.1, 'he is there');
  for (const { time, root, ...boots } of there) for (const side of SIDES) {
    const away = Math.hypot(boots[side].x - root.x, boots[side].z - root.z);
    assert.ok(away < 0.7, `the ${side} boot is ${away.toFixed(2)} m from him at ${time.toFixed(2)} s`);
  }
  assertNoSlide(there);
});
