const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules } = require('./support/simulation-scene.cjs');

/* The picture hears of a trick, a header or a tackle only some time after it has begun. */
const loaded = bundleModules(['scene-action-entry.js']), ENTRY_SECONDS = require('../src/data/match-sim-view.json').pose.actionEntrySeconds, header = { name: 'header', t0: 0.9 }, trick = { name: 'juggle', t0: 1 };

function enter({ easeIntoAction }, actor, moments) {
  return moments.map(({ time, act = null, motion = null, firstSample = false }) => easeIntoAction(actor, { act, motion }, { time, firstSample }));
}

test('he goes into it from the way the last picture had him', async () => {
  const module = await loaded, actor = {}, [heard, half, whole] = enter(module, actor, [0, 0.5, 1].map(share => ({ time: 1 + share * ENTRY_SECONDS, motion: header })));
  assert.equal(heard.motion.weight, 0);
  assert.ok(half.motion.weight > 0.3 && half.motion.weight < 0.7);
  assert.equal(whole.motion.weight, 1);
  assert.equal(whole.motion.name, header.name);
});

test('a second one is entered anew, and one does not hold up the other', async () => {
  const module = await loaded, actor = {};
  const [, before, both] = enter(module, actor, [{ time: 1, act: trick }, { time: 2, act: trick }, { time: 2.02, act: trick, motion: header }]);
  assert.equal(before.act.weight, 1);
  assert.equal(both.act.weight, 1);
  assert.ok(both.motion.weight < 0.2);
  assert.equal(module.entryShare(actor, 2.02), 1);
});

test('a keeper of a match goes into it like everybody else', async () => {
  const keeper = { keeper: true, sceneSaves: [] };
  assert.equal(enter(await loaded, keeper, [{ time: 1, motion: header }])[0].motion.weight, 0);
});

test('a laboratory keeper, and a man the picture begins with, are in it at once', async () => {
  const module = await loaded;
  assert.equal(enter(module, { keeper: true }, [{ time: 1, act: trick }])[0].act.weight, 1);
  assert.equal(enter(module, {}, [{ time: 1, act: trick, firstSample: true }])[0].act.weight, 1);
  assert.deepEqual(enter(module, {}, [{ time: 1 }])[0], { act: null, motion: null });
});
