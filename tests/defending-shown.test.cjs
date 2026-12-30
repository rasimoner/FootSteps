const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules } = require('./support/simulation-scene.cjs');

// A ball won cleanly is told to the player at once.
const MAN = 'user-7', tackle = fields => ({ type: 'tackle', tick: 5, fromId: MAN, toId: 'o1', kind: 'standing', success: true, ...fields });

async function told(...steps) {
  const { createWonBallCall } = await bundleModules(['won-ball-call.js']), said = [], call = createWonBallCall(text => said.push(text)), simulation = { events: [] };
  for (const events of [[], ...steps]) { simulation.events.push(...events); for (let picture = 0; picture < 3; picture++) call.draw({}, { simulation, selectedId: MAN }); }
  return said;
}

test('every way of winning it cleanly has its word, once', async () => {
  assert.deepEqual(await told([tackle({})]), ['Temiz aldın!']);
  assert.deepEqual(await told([tackle({ kind: 'sliding' })]), ['Kayarak aldın!']);
  assert.deepEqual(await told([{ type: 'interception', tick: 5, fromId: 'o1', toId: MAN, success: true }]), ['Pası kestin!']);
});

test('nothing is said about a foot put in for nothing, a foul with it, or what somebody else has done', async () => {
  assert.deepEqual(await told([tackle({ success: false })]), []);
  assert.deepEqual(await told([tackle({}), { type: 'foul', tick: 5, fromId: MAN, toId: 'o1' }]), []);
  assert.deepEqual(await told([tackle({ fromId: 'user-3' })], [{ type: 'interception', tick: 6, fromId: 'o1', toId: MAN, success: false }]), []);
});

test('clean ones in a row are counted until one goes wrong', async () => {
  assert.deepEqual(await told([tackle({})], [tackle({ tick: 9 })], [tackle({ tick: 14, success: false })], [tackle({ tick: 20 })]), ['Temiz aldın!', '2 temiz top üst üste!', 'Temiz aldın!']);
});
