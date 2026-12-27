const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeFlights } = require('../tools/flight-report/summary.cjs');
const { summarizeFinesse } = require('../tools/finesse-report/summary.cjs');

const landing = fields => ({ fallMetres: 2, downwards: 6, apex: 0.7, speedBefore: 10, speedAfter: 6, ...fields });

test('the flight report counts the balls that come off the grass, those from above a metre apart', () => {
  const { landings } = summarizeFlights({ landings: [landing(), landing({ fallMetres: 3, apex: 0 }), landing({ fallMetres: 0.4, apex: 0.1 })], airPace: [] });
  assert.deepEqual([landings.all.landings, landings.all['bounced %']], [3, 66.7]);
  assert.deepEqual([landings['from above 1 m'].landings, landings['from above 1 m']['bounced %']], [2, 50]);
  assert.equal(landings.all['pace kept'], 0.6);
});

test('the flight report says what the air leaves of the pace, for hard balls apart', () => {
  const pace = summarizeFlights({ landings: [], airPace: [{ share: 0.98, speed: 20 }, { share: 1, speed: 8 }] })['pace kept in the air each step'];
  assert.deepEqual([pace.all, pace['above 15 m/s']], [{ steps: 2, kept: 0.99 }, { steps: 1, kept: 0.98 }]);
});

const shot = fields => ({ scene: 'one-on-one', kind: 'placed', corner: 'far', fromLine: 10, outcome: 'save', onTarget: true, metres: 11, pace: 18, xg: 0.2, bend: 0.3, ...fields });

test('the finesse report sets the goals of each corner side by side and leaves out what was shot from outside the box', () => {
  const { all: rows, distance } = summarizeFinesse([shot({ outcome: 'goal' }), shot({ metres: 14 }), shot({ corner: 'near', onTarget: false, outcome: 'wide' }), shot({ fromLine: 20, outcome: 'goal' })]);
  assert.deepEqual(Object.keys(rows), ['one-on-one · placed · far', 'one-on-one · placed · near']);
  const { shots, 'goal %': goals, 'save %': saves, 'bends m': bend } = rows['one-on-one · placed · far'];
  assert.deepEqual([shots, goals, saves, bend], [2, 50, 50, 0.3]);
  assert.equal(rows['one-on-one · placed · near']['wide %'], 100);
  assert.deepEqual(['under', 'over'].map(side => distance[`one-on-one · placed · far · ${side} 12 m`]['goal %']), [100, 0]);
});
