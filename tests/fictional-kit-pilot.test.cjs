const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const meshRoot = '../src/core/presentation/match3d/newview/';

test('shirt geometry receives optional folds while the animation rig and valid skin weights are preserved', async () => {
  const [{ loadRig }, { buildFootballerGeometry }] = await Promise.all([
    import(meshRoot + 'rig.js'), import(meshRoot + 'footballer.js'),
  ]);
  const saved = JSON.parse(readFileSync(path.resolve(__dirname, '../src/assets/models/footballer-rig.json'), 'utf8'));
  const { skeleton } = loadRig(saved).newInstance();
  const current = buildFootballerGeometry(skeleton, { customHead: true });
  const candidate = buildFootballerGeometry(skeleton, { customHead: true, customKit: true, silhouettePilot: true });
  assert.ok(candidate.getIndex().count > current.getIndex().count);
  assert.ok(candidate.getIndex().count < current.getIndex().count * 1.9);
  for (const geometry of [current, candidate]) {
    const weights = geometry.getAttribute('skinWeight'), indices = geometry.getAttribute('skinIndex');
    assert.equal(weights.count, geometry.getAttribute('position').count);
    assert.ok(indices.array.every(index => index < skeleton.bones.length));
    for (let row = 0; row < weights.count; row++) {
      const sum = weights.getX(row) + weights.getY(row) + weights.getZ(row) + weights.getW(row);
      assert.ok(Math.abs(1 - sum) < 1e-6);
    }
  }
});
