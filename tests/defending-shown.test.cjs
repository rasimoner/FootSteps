const test = require('node:test');
const assert = require('node:assert/strict');
const { defendingSide } = require('./support/defending-side.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');

/* A ball won cleanly is told to the player at once, and while a team-mate presses for him he sees which passes he closes himself. */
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

// He stands `aside` metres beside the way from the ball to the rival striker.
function inTheLane({ aside = 0 } = {}) {
  const scene = defendingSide({ side: 0, ball: [30, 0] }), { by, rival, place, at } = scene, man = by('LCM'), receiver = place(rival('CAM'), at(18, 0));
  for (const other of scene.rivals.players) if (other !== receiver && other !== scene.carrier && other.slot !== 'GK') place(other, at(75, other.position.y));
  place(man, at(24, aside));
  return { ...scene, man, receiver };
}

test('a man closes the pass he stands in the way of, and no other', async () => {
  const { closedLanes } = await bundleModules(['closed-lanes.js']), { man, receiver, simulation } = inTheLane(), beside = inTheLane({ aside: 3 }), lanes = () => closedLanes(simulation, man);
  assert.equal(lanes().map(({ receiverId }) => receiverId).join(), String(receiver.id));
  assert.equal(closedLanes(beside.simulation, beside.man).length, 0, 'beside it he closes nothing');
  Object.assign(simulation.ball, { ownerId: null, carry: null });
  assert.equal(lanes().length, 0, 'nobody can pass');
});

test('the passes he closes are drawn while a team-mate presses for him, and only then', async () => {
  const view = await bundleModules(['lane-mark.js']), { PerspectiveCamera } = await import('three'), { simulation, team, man, receiver } = inTheLane(), points = [];
  const line = index => ({ setAttribute(_, value) { points[index] = value; } }), mark = { toggleAttribute(_, on) { mark.isHidden = on; }, querySelectorAll: () => [0, 1, 2, 3].map(line) };
  const lanes = view.createLaneMark({ insertAdjacentHTML() {}, querySelector: () => mark }), camera = new PerspectiveCamera(46, 844 / 390, 0.1, 400), { x, y: z } = simulation.ball.position;
  camera.position.set(x, 14, z + 22); camera.lookAt(x, 0, z); camera.updateMatrixWorld();
  const frame = { phase: 'playing', ball: { position: { x, z } }, players: [{ id: receiver.id, position: { x: receiver.position.x, z: receiver.position.y } }] };
  const draw = helperId => lanes.draw({ frame, camera }, { simulation, team, selectedId: man.id, defending: true, helperId });
  draw('somebody');
  assert.equal(mark.isHidden, false);
  assert.equal(points[0].split(' ').length, 2);
  assert.equal(points[2], '', 'one lane, one line');
  draw(null);
  assert.equal(mark.isHidden, true);
});
