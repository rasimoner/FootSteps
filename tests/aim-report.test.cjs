const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeAim } = require('../tools/aim-report/summary.cjs');

const shot = fields => ({ spot: 'left', pressSeconds: 0.1, distance: 10, from: { right: 0 }, xg: 0.2, aimedRight: -2.8, onTarget: true, isGoal: false, outcome: 'save', ...fields });

test('the aim report sets the goals against the chances, for the shots he aimed himself and for those he left to the match', () => {
  const { all } = summarizeAim([shot({ isGoal: true, outcome: 'goal' }), shot({ aimedRight: -4 }), shot({ onTarget: false, outcome: 'wide' }), shot({ spot: 'idle', xg: 0.5 })]);
  assert.deepEqual(all['thumb on the goal'], { shots: 3, xG: 0.6, goals: 1, 'goals / xG %': 166.7, 'aimed between the posts %': 66.7, 'on target %': 66.7, 'saved %': 33.3, 'blocked %': 0, 'wide or over %': 33.3 });
  assert.deepEqual([all['thumb off the stick'].shots, all['thumb off the stick'].xG], [1, 0.5]);
});

test('the aim report splits them by distance, corner, press, and by the corner that is nearer to him', () => {
  const { distance, corner, press, side } = summarizeAim([shot({ from: { right: -6 } }), shot({ distance: 12, spot: 'right', from: { right: -6 } }), shot({ distance: 18, spot: 'centre', pressSeconds: 0.7 }), shot({ distance: 30, from: { right: 1 } })]);
  const shots = rows => Object.fromEntries(Object.entries(rows).map(([name, row]) => [name, row.shots]));
  assert.deepEqual(shots(distance), { '0-12 m': 1, '12-18 m': 1, '18 m +': 2 });
  assert.deepEqual(shots(corner), { left: 2, right: 1, centre: 1 });
  assert.deepEqual(shots(press), { 0.1: 3, 0.7: 1 });
  assert.deepEqual(shots(side), { 'near corner': 1, 'far corner': 1 });
});
