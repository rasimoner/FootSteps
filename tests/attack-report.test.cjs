const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeAttacks } = require('../tools/attack-report/summary.cjs');

const attack = fields => ({ nearest: 50, end: 'tackle', passes: 2, ...fields }), shot = fields => ({ metres: 15, outcome: 'save', xg: 0.1, skill: 70, isAlone: false, isThrough: false, ...fields });
const match = fields => ({ attacks: [], shots: [], pressed: [], tackles: [], facing: [], regains: [], receptions: [], counts: { goals: 1 }, ...fields });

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

test('the attack report tells how many tackles win the ball, by kind and by how good a tackler it was', () => {
  const tackle = fields => ({ kind: 'standing', result: 'missed', skill: 80, ...fields });
  const tackles = [tackle({ result: 'won' }), tackle({}), tackle({ skill: 50 }), tackle({ skill: 50, kind: 'sliding', result: 'loose' })], facing = [...Array(60).fill(80), ...Array(30).fill(50)];
  const { 'the tackles of both teams': rows } = summarizeAttacks([match({ tackles, facing }), match({})]);
  assert.deepEqual(rows.all, { 'a match': 2, won: 0.5, loose: 0.5, missed: 1, 'won %': 25 });
  assert.deepEqual([rows.standing['won %'], rows.sliding.loose], [33.3, 0.5]);
  const { 'a good tackler, 75 and more': good, 'a poor one, below 60': poor } = rows;
  assert.deepEqual([good['won %'], good['a minute before the ball'], good['won a minute before the ball']], [50, 2, 1]);
  assert.deepEqual([poor['won %'], poor['a minute before the ball']], [0, 4]);
});

test('the attack report tells how often the ball is won back and how near somebody is at the first touch', () => {
  const regains = [{ end: 'won' }, { end: 'foul' }, { end: 'they keep it' }, { end: 'they keep it' }], receptions = [{ metres: 6 }, { metres: 1 }, { metres: 3 }];
  const report = summarizeAttacks([match({ regains, receptions })]);
  assert.deepEqual(report['eight seconds after the other team has it']['every second'], { moments: 4, 'won %': 25, 'foul %': 25, 'stopped %': 0, 'they keep it %': 50 });
  assert.deepEqual(report['when a pass comes to its man']['the first touch'], { passes: 3, 'nearest opponent, m': 3, 'within 2.5 m %': 33.3, 'within 4 m %': 66.7 });
});

/* A match of which only what the watcher looks at is made up: the home team has the ball at the feet of `holder`. */
function watchedMatch(holder) {
  const player = (id, x) => ({ id, slot: id, teamId: id.startsWith('h') ? 'home' : 'away', position: { x, y: 0 }, attributes: { tackling: 70 } });
  return { teams: [{ id: 'home', players: [player('h1', 0), player('h2', 10)] }, { id: 'away', players: [player('a1', 2), player('a2', 20)] }],
    ball: { teamId: 'home', ownerId: holder, position: { x: 0, y: 0 } }, events: [], match: { phase: 'playing' }, referee: {} };
}

test('a ball that is won back within eight seconds counts from every second before it, and one given back by the referee does not', () => {
  const { defenceWatcher } = require('../tools/attack-report/defenders.cjs'), simulation = watchedMatch('h1'), watcher = defenceWatcher();
  for (let step = 0; step < 21; step++) watcher.watch(simulation);
  Object.assign(simulation.ball, { teamId: 'away', ownerId: 'a1' });
  watcher.watch(simulation);
  assert.deepEqual(watcher.seen.regains.map(({ end }) => end), ['won', 'won', 'won']);
  assert.equal(watcher.seen.facing.length, 3, 'the one two metres from the ball stood before it three seconds');
  Object.assign(simulation.ball, { teamId: 'home', ownerId: 'h1' });
  for (let step = 0; step < 10; step++) watcher.watch(simulation);
  simulation.events.push({ type: 'foul', teamId: 'home' });
  watcher.watch(simulation);
  assert.equal(watcher.seen.regains.at(-1).end, 'foul');
});

test('the nearest opponent at the first touch is the one who is there when the pass comes to its man', () => {
  const { defenceWatcher } = require('../tools/attack-report/defenders.cjs'), simulation = watchedMatch('h1'), watcher = defenceWatcher();
  Object.assign(simulation.ball, { ownerId: null, flight: { teamId: 'home', fromId: 'h1', fromPos: { x: 0, y: 0 } } });
  watcher.watch(simulation);
  Object.assign(simulation.ball, { ownerId: 'h2', flight: null });
  watcher.watch(simulation);
  assert.deepEqual(watcher.seen.receptions, [{ metres: 8, passed: 10 }]);
});
