const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadGame } = require('./support/game.cjs');

const dock = { left: 10, right: 310, top: 620, bottom: 685, width: 300 };
const placements = [
  { left: 15, width: 47 }, { left: 65, width: 47 }, { left: 115, width: 47 },
  { left: 165, width: 47 }, { left: 215, width: 47 }, { left: 265, width: 47 },
];

test('the glass cursor follows the pointer without leaving the dock', () => {
  const { glassLensFrame } = loadGame({ quiet: true }).api;
  assert.deepEqual({ ...glassLensFrame(dock, placements[2]) }, { offset: 105, width: 47 });
  assert.deepEqual({ ...glassLensFrame(dock, placements[2], 145) }, { offset: 111.5, width: 47 });
  assert.equal(glassLensFrame(dock, placements[0], 10).offset, 0);
  assert.equal(glassLensFrame(dock, placements[5], 310).offset, 253);
});

test('the closest tab follows the actual button geometry, including the ends', () => {
  const { closestGlassTab } = loadGame({ quiet: true }).api;
  assert.equal(closestGlassTab(placements, 20), 0);
  assert.equal(closestGlassTab(placements, 129), 2);
  assert.equal(closestGlassTab(placements, 260), 4);
  assert.equal(closestGlassTab(placements, 310), 5);
});

test('the safe fallback keeps cancellation and the original confirmation contract', () => {
  const game = loadGame({ quiet: true });
  let selections = 0;
  game.ctx.confirm = () => false;
  game.api.confirmGameDialog({ title: 'Kariyer', message: 'Onaylıyor musun?' }, () => selections++);
  assert.equal(selections, 0);
  game.ctx.confirm = () => true;
  game.api.confirmGameDialog({ title: 'Kariyer', message: 'Onaylıyor musun?' }, () => selections++);
  assert.equal(selections, 1);
});

test('drag width and optical emphasis blend continuously between segments', () => {
  const { glassDragFrame, glassTabEnergy } = loadGame({ quiet: true }).api;
  const segments = [{ left: 10, width: 40 }, { left: 50, width: 80 }];
  const mid = (30 + 90) / 2;
  assert.equal(glassDragFrame(dock, segments, mid).width, 60);
  assert.equal(glassDragFrame(dock, segments, 30).width, 40);
  assert.equal(glassDragFrame(dock, segments, 90).width, 80);
  assert.equal(glassTabEnergy(segments[0], 30), 1);
  assert.equal(glassTabEnergy(segments[0], 50), 0.5);
  assert.equal(glassTabEnergy(segments[0], 90), 0);
});
