const test = require('node:test');
const assert = require('node:assert/strict');

test('portrait removes only the original head while preserving the body topology and skin weights', async () => {
  const { preserveSantraBody } = await import('../src/core/presentation/sim/santra-face-fit.js');
  const THREE = await import('three');
  const rig = { styles: [[0, 1, 2]], parts: [
    { bone: 0, segments: 2, color: '#ffffff', rows: [[1], [1.5]] },
    { bone: 2, segments: 2, color: '#b77858', rows: [[1.49], [1.648]] },
    { bone: 2, segments: 2, color: '#b77858', rows: [[1.581], [1.816]] },
  ] };
  const geo = new THREE.BufferGeometry();
  const points = Array.from({length: 18}, (_, i) => [i * .003, 1 + i * .02, .04]).flat();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(54).fill(.3), 3));
  geo.setIndex([0,1,3,1,4,3,6,7,9,7,10,9,12,13,15,13,16,15]);
  const fitted = preserveSantraBody(geo, { rig, style: 0, tone: '#d1a389' });
  assert.deepEqual(Array.from(fitted.index.array), [0,1,3,1,4,3,6,7,9,7,10,9]);
  assert.deepEqual(Array.from(fitted.attributes.position.array.slice(0,18)), Array.from(geo.attributes.position.array.slice(0,18)));
  assert.equal(geo.index.count, 18);
});

test('the new proportions widen and enlarge the skull and upper neck without moving the collar', async () => {
  const { fitSkullPoint, fitNeckPoint, previousProportions, athleticProportions } = await import('../src/core/presentation/sim/santra-face-fit.js');
  const temple = [.09, 1.78, .02], collar = [.07, 1.49, -.01], upperNeck = [.08, 1.648, .025];
  const before = fitSkullPoint(temple, previousProportions), after = fitSkullPoint(temple, athleticProportions);
  assert.ok(after[0] / before[0] > 1.08);
  assert.ok(after[1] - before[1] > .022);
  assert.deepEqual(fitNeckPoint(collar, athleticProportions), fitNeckPoint(collar, previousProportions));
  const oldNeck = fitNeckPoint(upperNeck, previousProportions), newNeck = fitNeckPoint(upperNeck, athleticProportions);
  assert.ok(newNeck[0] / oldNeck[0] > 1.20);
});

test('the neutral reflected skin light belongs to the portrait only and keeps the original material and atlas', async () => {
  const THREE = await import('three');
  const { createPortraitSkinMaterial } = await import('../src/core/presentation/sim/portrait-skin-light.js');
  const body = new THREE.MeshPhongMaterial({ vertexColors: true, map: new THREE.Texture(), shininess: 16 });
  const face = createPortraitSkinMaterial(body);
  assert.notEqual(face, body);
  assert.equal(face.map, body.map);
  assert.equal(face.vertexColors, true);
  assert.equal(face.shininess, body.shininess);
  const original = { fragmentShader: '#include <lights_fragment_end>' }, candidate = { ...original };
  body.onBeforeCompile(original);
  face.onBeforeCompile(candidate);
  assert.equal(original.fragmentShader, '#include <lights_fragment_end>');
  assert.match(candidate.fragmentShader, /reflectedLight\.indirectDiffuse/);
  assert.doesNotMatch(candidate.fragmentShader, /reflectedLight\.directDiffuse\s*=/);
  let disposed = false;
  face.addEventListener('dispose', () => { disposed = true; });
  body.dispose();
  assert.equal(disposed, true);
});

test('baked forehead and nose skin cannot receive eyebrow pigment outside the brow', () => {
  const asset = require('../src/assets/models/fictional-head-pilot.json');
  const skinRegions = [([x,y,z]) => Math.abs(x) < .008 && y > 1.725 && y < 1.76 && z > .05,
    ([x,y,z]) => Math.abs(x) < .008 && y > 1.658 && y < 1.67 && z > .075];
  for (const inRegion of skinRegions) {
    const colors = [];
    for (let index = 0; index < asset.p.length; index += 3) {
      if (inRegion(asset.p.slice(index,index+3))) colors.push(asset.c[index]);
    }
    assert.ok(colors.length >= 5);
    assert.ok(Math.min(...colors) > .45, 'Central facial skin must not be tinted like eyebrow hair');
  }
});
