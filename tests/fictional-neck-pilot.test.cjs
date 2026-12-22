const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

test('neck correction keeps the collar fixed and moves the skull base down and forward', async () => {
  const root = '../src/core/presentation/';
  const [{ loadRig }, { createFictionalNeck, previousNeckFit, anatomicalNeckFit }] = await Promise.all([
    import(root + 'match3d/newview/rig.js'), import(root + 'sim/fictional-neck-pilot.js'),
  ]);
  const data = JSON.parse(readFileSync(path.resolve(__dirname, '../src/assets/models/footballer-rig.json'), 'utf8'));
  const { skeleton } = loadRig(data).newInstance();
  const { Matrix4 } = await import('three');
  const body = { skeleton, bindMatrix: new Matrix4() };
  const old = createFictionalNeck(body, '#ddaa88', previousNeckFit).geometry.getAttribute('position');
  const next = createFictionalNeck(body, '#ddaa88', anatomicalNeckFit).geometry.getAttribute('position');
  for (let i=0; i<24; i++) {
    assert.ok(Math.abs(old.getY(i) - next.getY(i)) < 1e-5);
    assert.ok(Math.abs(old.getZ(i) - next.getZ(i)) < 1e-5);
  }
  assert.ok(next.getY(96) < old.getY(96) - .020);
  assert.ok(next.getZ(96) > old.getZ(96) + .020);
  assert.equal(next.count, old.count);
});
