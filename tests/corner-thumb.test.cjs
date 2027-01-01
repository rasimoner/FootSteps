/* What the thumb means at a corner of his own: from the far flag he looks the other way than the broadcast, and the ground under his thumb does not turn while the
   ball is in the air. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules } = require('./support/simulation-scene.cjs');

const UP_AND_RIGHT = { x: .6, y: -.6 }, ON_THE_PITCH = { x: -.6, y: .6 };
const load = () => Promise.all([bundleModules(['corner-thumb.js']), import('three')]);

async function cornerFrom(flag) {
  const [{ createCornerThumb }, { PerspectiveCamera }] = await load(), thumb = createCornerThumb(), camera = new PerspectiveCamera();
  const standAt = side => { camera.position.set(30, 15, 34 * side); camera.lookAt(45, 0, 0); camera.updateMatrixWorld(); };
  return { look(view, side = flag) { standAt(side); thumb.draw(camera, view); }, read: (input, aimed = null) => thumb.read(input, aimed), clear: () => thumb.clear() };
}
const way = ({ x, y }) => ({ x, y });

test('from the far flag a held thumb means the same way on the pitch before the kick, in the air and while the camera comes round', async () => {
  const corner = await cornerFrom(-1);
  for (const [view, side] of [['corner', -1], ['flight', -1], ['return', -1], ['return', 1], ['', 1]]) {
    corner.look(view, side);
    assert.deepEqual(way(corner.read(UP_AND_RIGHT)), ON_THE_PITCH, `${view || 'chosen camera'} from side ${side}`);
  }
});

test('once the ball has been touched, a thumb that is lifted or points elsewhere means what it does in every other picture', async () => {
  for (const next of [{ x: 0, y: 0 }, { x: -.6, y: -.6 }]) {
    const corner = await cornerFrom(-1);
    corner.look('flight');
    corner.read(UP_AND_RIGHT);
    corner.look('return', 1);
    assert.equal(corner.read(next), null);
    assert.equal(corner.read(UP_AND_RIGHT), null, 'and it stays so');
  }
});

test('in the air he may turn his thumb, and it goes on meaning the picture', async () => {
  const corner = await cornerFrom(-1);
  corner.look('flight');
  assert.deepEqual(way(corner.read({ x: -1, y: 0 })), { x: 1, y: -0 });
  assert.deepEqual(way(corner.read({ x: 0, y: 1 })), { x: -0, y: -1 });
});

test('from the near flag the thumb is what it has always been', async () => {
  const corner = await cornerFrom(1);
  corner.look('corner');
  assert.deepEqual(way(corner.read(UP_AND_RIGHT)), UP_AND_RIGHT);
  corner.look('return');
  assert.equal(corner.read(UP_AND_RIGHT), null);
});

test('where he aims in the picture stays as it is; the arrows of a keyboard turn the shot they hold with them', async () => {
  const corner = await cornerFrom(-1), aimed = { ...UP_AND_RIGHT, aim: { x: 1, y: .2 }, preparing: { action: 'shot', x: 1, y: .2 } };
  corner.look('flight');
  assert.deepEqual(corner.read(UP_AND_RIGHT, aimed), { ...aimed, ...ON_THE_PITCH });
  assert.deepEqual(way(corner.read({ ...UP_AND_RIGHT, preparing: { action: 'shot', ...UP_AND_RIGHT } }).preparing), ON_THE_PITCH);
});
