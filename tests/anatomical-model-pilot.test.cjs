const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

function undirectedEdges(indices) {
  const edges = new Map();
  for (let i = 0; i < indices.length; i += 3) for (let j = 0; j < 3; j++) {
    const a = indices[i + j], b = indices[i + (j + 1) % 3], key = a < b ? a + ':' + b : b + ':' + a;
    edges.set(key, (edges.get(key) ?? 0) + 1);
  }
  return edges;
}

function connectedSurfaceCount(geometry) {
  const parent = Array.from({ length: geometry.attributes.position.count }, (_, i) => i);
  function root(index) {
    while (parent[index] !== index) index = parent[index];
    return index;
  }
  const indices = geometry.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    const [a,b,c] = indices.slice(i,i+3);
    parent[root(a)] = root(b);
    parent[root(c)] = root(b);
  }
  return new Set(parent.map((_, i) => root(i))).size;
}

test('the skull and neck share actual vertices with no open edge at their join', async () => {
  const THREE = await import('three');
  const { faceBoundary, stitchAnatomicalNeck } = await import('../src/core/presentation/sim/anatomical-neck-join.js');
  const head = JSON.parse(readFileSync(path.join(__dirname, '../src/assets/models/fictional-head-pilot.json'), 'utf8'));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(head.p, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(head.c, 3));
  geometry.setIndex(head.i);
  const opening = faceBoundary(geometry.index.array), original = geometry.attributes.position.count;
  const weights = stitchAnatomicalNeck(geometry, head.tone), collar = faceBoundary(geometry.index.array);
  assert.equal(opening.length, 60);
  assert.equal(collar.length, opening.length);
  assert.ok(collar.every(index => index >= original && weights[index] === 0));
  assert.equal(weights.length, geometry.attributes.position.count);
  assert.ok(weights.every(weight => Number.isFinite(weight) && weight >= 0 && weight <= 1));
  assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
  assert.ok(opening.every(index => !collar.includes(index)));
});

test('both hands form one closed surface per hand and use their respective existing forearm bone', async () => {
  const { anatomicalHand } = await import('../src/core/presentation/sim/anatomical-hand.js');
  for (const side of [-1,1]) {
    const bone = side < 0 ? 7 : 12;
    const geometry = anatomicalHand({ side, tone: '#d1a389', bone });
    assert.ok([...undirectedEdges(geometry.index.array).values()].every(value => value === 2));
    assert.equal(connectedSurfaceCount(geometry), 1);
    assert.ok(geometry.index.count / 3 < 6500);
    const weights = geometry.attributes.skinWeight, indices = geometry.attributes.skinIndex;
    for (let i = 0; i < weights.count; i++) {
      assert.equal(weights.getX(i), 1);
      assert.equal(indices.getX(i), bone);
    }
    geometry.computeBoundingBox();
    assert.ok(geometry.boundingBox.min.y < .71);
    assert.ok(geometry.boundingBox.max.y > .88);
  }
});

test('posterior neck passes continuously into the lower skull at the marked side profile', async () => {
  const THREE = await import('three');
  const { stitchAnatomicalNeck } = await import('../src/core/presentation/sim/anatomical-neck-join.js');
  const { fitSkullPoint, athleticProportions } = await import('../src/core/presentation/sim/santra-face-fit.js');
  const asset = JSON.parse(readFileSync(path.join(__dirname, '../src/assets/models/fictional-head-pilot.json'), 'utf8'));
  const positions = [];
  for (let i = 0; i < asset.p.length; i += 3) positions.push(...fitSkullPoint(asset.p.slice(i,i+3), athleticProportions));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(asset.c, 3));
  geometry.setIndex(asset.i);
  stitchAnatomicalNeck(geometry, asset.tone);
  const point = geometry.attributes.position;
  const rear = [1.60,1.61,1.62,1.63,1.64,1.65].map(height => {
    let depth = Infinity;
    for (let i = 0; i < point.count; i++) {
      if (Math.abs(point.getY(i) - height) < .005 && Math.abs(point.getX(i)) < .035) depth = Math.min(depth, point.getZ(i));
    }
    assert.ok(Number.isFinite(depth));
    return depth;
  });
  // The prior profile returned 8.3 mm toward the face in one 1 cm step, making a visible notch.
  assert.ok(rear.slice(1).every((depth, i) => depth - rear[i] < .002));
});

test('the fuller neck candidates keep head scale while expanding the neck, with a closed collar in the preferred fit', async () => {
  const THREE = await import('three');
  const { stitchAnatomicalNeck } = await import('../src/core/presentation/sim/anatomical-neck-join.js');
  const { fitSkullPoint, athleticProportions } = await import('../src/core/presentation/sim/santra-face-fit.js');
  const { neckProfiles, previousNeckProfile } = await import('../src/core/presentation/sim/neck-profile-pilot.js');
  const asset = JSON.parse(readFileSync(path.join(__dirname, '../src/assets/models/fictional-head-pilot.json'), 'utf8'));
  const positions = [];
  for (let i = 0; i < asset.p.length; i += 3) positions.push(...fitSkullPoint(asset.p.slice(i,i+3), athleticProportions));
  for (const profile of Object.values(neckProfiles)) {
    assert.ok(profile.opening.width * profile.opening.depth > 1.4 * previousNeckProfile.opening.width * previousNeckProfile.opening.depth);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(asset.c, 3));
    geometry.setIndex(asset.i);
    const weights = stitchAnatomicalNeck(geometry, asset.tone, profile);
    assert.ok(weights.every(weight => Number.isFinite(weight) && weight >= 0 && weight <= 1));
    assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
    if (profile.sealCollar) assert.ok([...undirectedEdges(geometry.index.array).values()].every(value => value === 2));
    assertUpperSkullUnchanged(geometry, positions);
  }
});

function assertUpperSkullUnchanged(geometry, positions) {
  const point = geometry.attributes.position;
  for (let i = 0; i < positions.length / 3; i++) {
    if (positions[i * 3 + 1] < 1.70) continue;
    assert.ok(Math.abs(point.getX(i) - positions[i * 3]) < 1e-6);
    assert.ok(Math.abs(point.getY(i) - positions[i * 3 + 1]) < 1e-6);
    assert.ok(Math.abs(point.getZ(i) - positions[i * 3 + 2]) < 1e-6);
  }
}

test('marked upper nape is recessed without translating jaw, hair or the lower neckline', async () => {
  const { relieveUpperNape } = await import('../src/core/presentation/sim/anatomical-neck-join.js');
  const points = [
    .025,1.642,-.087,
    -.025,1.642,-.087,
    .025,1.642,.050,
    .025,1.710,-.100,
    .025,1.550,-.070,
    .085,1.642,-.070,
  ];
  const before = points.slice();
  relieveUpperNape(points,.024);
  assert.ok(points[2] - before[2] > .020);
  assert.equal(points[2],points[5]);
  for (let i=6;i<points.length;i++) assert.equal(points[i],before[i]);
  for (let i=0;i<points.length;i+=3) {
    assert.equal(points[i],before[i]);
    assert.equal(points[i+1],before[i+1]);
  }
});

test('the lower neckline has continuous outward skin normals independent of the hidden closing cap', async () => {
  const THREE = await import('three');
  const { stitchAnatomicalNeck } = await import('../src/core/presentation/sim/anatomical-neck-join.js');
  const { fitSkullPoint, athleticProportions } = await import('../src/core/presentation/sim/santra-face-fit.js');
  const { neckProfiles } = await import('../src/core/presentation/sim/neck-profile-pilot.js');
  const asset = JSON.parse(readFileSync(path.join(__dirname, '../src/assets/models/fictional-head-pilot.json'), 'utf8'));
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  for (let i = 0; i < asset.p.length; i += 3) positions.push(...fitSkullPoint(asset.p.slice(i,i+3), athleticProportions));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(asset.c, 3));
  geometry.setIndex(asset.i);
  geometry.computeVertexNormals(); // The real face arrives with normals before the neck is appended.
  stitchAnatomicalNeck(geometry, asset.tone, neckProfiles['neck-nape']);
  const {position, normal} = geometry.attributes;
  assert.equal(normal.count, position.count);
  for (let i = asset.p.length / 3; i < position.count - 1; i++) {
    if (position.getY(i) > 1.52) continue;
    const radial = new THREE.Vector3(position.getX(i), 0, position.getZ(i) + .010).normalize();
    const direction = new THREE.Vector3().fromBufferAttribute(normal, i);
    assert.ok(radial.dot(direction) > .9, 'the visible neckline must not shade like its invisible cap');
  }
});

test('the aligned throat relaxes only the forward bulge, preserving lateral volume, rear line and collar', async () => {
  const { neckProfiles } = await import('../src/core/presentation/sim/neck-profile-pilot.js');
  const before = neckProfiles['neck-nape'], after = neckProfiles['neck-axis-b'];
  assert.equal(after.upperNapeRelief, before.upperNapeRelief);
  const oldRows = [before.opening, ...before.rings], newRows = [after.opening, ...after.rings];
  for (const [i, old] of oldRows.entries()) {
    const next = newRows[i];
    assert.equal(next.width, old.width);
    assert.equal(next.y, old.y);
    assert.equal(next.head, old.head);
    assert.ok(Math.abs((next.center - next.depth) - (old.center - old.depth)) < 1e-9);
    assert.ok(next.center + next.depth <= old.center + old.depth + 1e-9);
  }
  assert.ok(before.opening.center + before.opening.depth - after.opening.center - after.opening.depth > .015);
  assert.deepEqual(after.rings.at(-1), before.rings.at(-1));
});
