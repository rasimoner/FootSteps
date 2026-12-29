const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeKeepers } = require('../tools/keeper-report/summary.cjs');
const { crossesOf, deliveriesOf, shotsOf } = require('../tools/keeper-report/deeds.cjs');

const teams = [{ id: 'user', players: [{ id: 'k', slot: 'GK' }, { id: 'a', slot: 'ST' }] }, { id: 'opponent', players: [{ id: 'K', slot: 'GK' }, { id: 'b', slot: 'ST' }] }];
const summary = deeds => summarizeKeepers({ crosses: [], deliveries: [], shots: [], duels: [], ...deeds });

test('the keeper report tells who has a cross in the end', () => {
  const events = [{ type: 'cross', fromId: 'b' }, { type: 'keeperClaim', fromId: 'k' }, { type: 'cross', fromId: 'b' }, { type: 'keeperPunch', fromId: 'k' }, { type: 'cross', fromId: 'b' }, { type: 'aerialContact', fromId: 'b' },
    { type: 'cross', fromId: 'b' }, { type: 'firstTouch', fromId: 'b', toId: 'a' }, { type: 'cross', fromId: 'b' }, { type: 'ballOut' }];
  assert.deepEqual(crossesOf({ events, teams }).map(({ end }) => end), ['taken', 'punched', 'attacker', 'defender', 'nobody']);
});

test('the keeper report tells how long he has held a ball, whether it arrives and whether a shot comes of it', () => {
  const thrown = { type: 'keeperDistribution', kind: 'throw', fromId: 'k', toId: 'a' };
  const events = [{ type: 'keeperClaim', fromId: 'k', time: 1 }, { ...thrown, time: 2 }, { type: 'firstTouch', toId: 'a', time: 3 }, { type: 'shot', teamId: 'user', time: 9 },
    { type: 'keeperClaim', fromId: 'k', time: 20 }, { ...thrown, time: 25 }, { type: 'firstTouch', toId: 'b', time: 26 }];
  assert.deepEqual(deliveriesOf({ events, teams }), [{ kind: 'throw', heldSeconds: 1, arrives: true, shot: true }, { kind: 'throw', heldSeconds: 5, arrives: false, shot: false }]);
  const { 'what he sends out': sent } = summary({ deliveries: deliveriesOf({ events, teams }) });
  assert.deepEqual([sent.quick.times, sent.quick['arrives %'], sent['not quick']['arrives %']], [1, 100, 0]);
});

test('the keeper report counts the goals beside the expected ones by distance and by how he saw the shot', () => {
  const shot = fields => ({ type: 'shot', fromPos: { x: 44.5, y: 0 }, xg: 0.5, keeper: { early: null, hidden: 0, bent: 0 }, ...fields });
  const events = [shot(), { type: 'goal' }, shot({ keeper: { early: null, hidden: 1, bent: 0 } }), { type: 'save' }, shot({ fromPos: { x: 32.5, y: 0 } }), { type: 'wide' }, shot({ penalty: true }), { type: 'goal' }];
  const { shots, 'how he sees them': seen } = summary({ shots: shotsOf({ events }) });
  assert.deepEqual([shots.all.shots, shots['0-12 m'].goals, shots['0-12 m']['goals / xG %'], shots['18 m +'].shots], [3, 1, 100, 1]);
  assert.deepEqual([seen['men in the way'].shots, seen['men in the way'].goals], [1, 0]);
});

test('the keeper report tells how a man alone before the keeper ends', () => {
  const duel = fields => ({ end: 'saved', threw: false, turns: 0, shot: { metres: 10, out: 4 }, ...fields });
  const { 'one against one': { all } } = summary({ duels: [duel(), duel({ end: 'goal', turns: 1 }), duel({ end: 'taken by the keeper', threw: true, shot: null })] });
  assert.deepEqual([all.duels, all['goal %'], all['taken by the keeper %'], all['turns back on the way %'], all['metres out at the shot']], [3, 33.3, 33.3, 33.3, 4]);
});
