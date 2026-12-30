const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeAttacks } = require('../tools/attack-report/summary.cjs');

const attack = fields => ({ nearest: 50, end: 'tackle', passes: 2, ...fields }), shot = fields => ({ metres: 15, outcome: 'save', xg: 0.1, skill: 70, isAlone: false, isThrough: false, ...fields });
const match = fields => ({ attacks: [], shots: [], pressed: [], counts: { goals: 1 }, ...fields });

test('the attack report puts every attack where it came the nearest to the goal, a match', () => {
  const { 'how far the attacks get': rows } = summarizeAttacks([match({ attacks: [attack({}), attack({ passes: 0 }), attack({ nearest: 12, end: 'shot' })] }), match({ attacks: [attack({ end: 'pass cut out' })], counts: { goals: 2 } })]);
  assert.deepEqual([rows['35-70 m']['a match'], rows['35-70 m'].tackle, rows['35-70 m']['pass cut out'], rows['35-70 m']['without a pass %']], [1.5, 1, 0.5, 33.3]);
  assert.deepEqual([rows['nearer than 25 m']['a match'], rows['nearer than 25 m'].shot, rows.all['a match']], [0.5, 0.5, 2]);
});

test('the attack report keeps the shots of a man alone before the keeper apart', () => {
  const { 'the shots of open play': rows } = summarizeAttacks([match({ shots: [shot({ outcome: 'goal', isThrough: true, metres: 9 }), shot({ isThrough: true, metres: 11 }), shot({ metres: 24, outcome: 'block' })] })]);
  assert.deepEqual([rows['one against one']['a match'], rows['one against one']['goal %'], rows['one against one'].metres], [2, 50, 10]);
  assert.deepEqual([rows['18 m and farther']['a match'], rows['18 m and farther']['blocked %'], rows.all['a match']], [1, 100, 3]);
});

test('the attack report tells how many he can play it to once somebody is on him', () => {
  const pressed = [{ open: 0, isOneAhead: false, isOneRunning: false }, { open: 2, isOneAhead: true, isOneRunning: true }, { open: 3, isOneAhead: true, isOneRunning: false }];
  const { 'whoever has somebody on him': { 'every half second': row } } = summarizeAttacks([match({ pressed })]);
  assert.deepEqual([row['men he can play it to'], row['none %'], row['two or more %'], row['one ahead of him %'], row['somebody runs forward %']], [1.67, 33.3, 66.7, 66.7, 33.3]);
});
