/* The body a footballer is dressed with (presentation/footballer/body-shape.js): one shared mesh, made as tall, as wide
   and as muscular as his record says. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadScene, sceneFixture } = require('./support/simulation-scene.cjs');

const asset = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/assets/models/footballer-body.json'), 'utf8'));
const { footballer: { figure } } = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data/match-sim-view.json'), 'utf8'));
const AVERAGE = { height: figure.modelHeight * 100, weight: figure.modelWeight, build: 'athletic' };

async function studio() {
  const { decodeBody } = await import('../src/core/presentation/footballer/body-model.js'), shape = await loadScene(), shared = decodeBody(asset);
  const make = record => { const own = shape.ownBody(shared); shape.shapeBody(own, shared, shape.figureOf(record)); return own; };
  return { shapeBody: shape.shapeBody, figureOf: shape.figureOf, shared, make };
}

// how far the skin reaches along one axis, between two heights and where `inside` says
function reach({ near: { attributes: { position } } }, { axis, heights: [low, high], inside }) {
  const values = [];
  for (let vertex = 0; vertex < position.count; vertex++) {
    const y = position.getY(vertex);
    if (y >= low && y <= high && inside(position.getX(vertex))) values.push(position.getComponent(vertex, axis));
  }
  return Math.max(...values) - Math.min(...values);
}
const X = 0, Z = 2;
const chest = body => reach(body, { axis: Z, heights: [1.2, 1.3], inside: x => Math.abs(x) < .1 });
const calf = body => reach(body, { axis: X, heights: [.3, .36], inside: x => x > 0 });
const boot = body => reach(body, { axis: X, heights: [0, .05], inside: x => x > 0 });

test('a man of the model\'s own size and build is the shared mesh', async () => {
  const { shared, make } = await studio(), own = make(AVERAGE), { array } = shared.near.attributes.position;
  own.near.attributes.position.array.forEach((value, index) => assert.ok(Math.abs(value - array[index]) < 1e-6));
});

test('he is as tall as his record says, and his head grows less than the rest of him', async () => {
  const { figureOf } = await studio();
  for (const height of [165, 181, 201]) assert.ok(Math.abs(figureOf({ ...AVERAGE, height }).scale * figure.modelHeight * 100 - height) < 1e-9);
  const tall = figureOf({ height: 200, weight: 92, build: 'athletic' }), small = figureOf({ height: 166, weight: 62, build: 'athletic' });
  assert.ok(tall.scale * tall.head > 1 && tall.scale * tall.head < tall.scale, 'a tall man\'s head is larger, but small beside him');
  assert.ok(small.scale * small.head < 1 && small.scale * small.head > small.scale);
});

test('weight is width: chest and legs follow it, boots and hands do not', async () => {
  const { make } = await studio(), light = make({ ...AVERAGE, weight: 68 }), heavy = make({ ...AVERAGE, weight: 90 });
  assert.ok(chest(heavy) > chest(light) * 1.08, `${chest(light)} → ${chest(heavy)}`);
  assert.ok(calf(heavy) > calf(light) * 1.05);
  assert.ok(Math.abs(boot(heavy) - boot(light)) < .002);
});

test('at the same weight a muscular man has wider shoulders and a slimmer waist than a slim one', async () => {
  const { figureOf } = await studio(), slim = figureOf({ ...AVERAGE, build: 'slim' }), strong = figureOf({ ...AVERAGE, build: 'strong' });
  const [arms, chestGirth, waist] = strong.girth.map((value, region) => value - slim.girth[region]);
  assert.ok(arms > 0 && chestGirth > 0 && waist < 0);
  assert.ok(strong.shoulders > slim.shoulders);
});

test('no record makes a body that is not one', async () => {
  const { figureOf } = await studio(), [slimmest, widest] = figure.girth;
  for (const record of [{ height: 160, weight: 110, build: 'broad' }, { height: 206, weight: 50, build: 'slim' }]) {
    for (const girth of figureOf(record).girth) assert.ok(girth > slimmest * .9 && girth < widest * 1.15, `${girth}`);
  }
});

test('his levels of detail share his own vertices and everything else with everyone', async () => {
  const { shared, make } = await studio(), own = make({ ...AVERAGE, weight: 90 });
  assert.equal(own.near.attributes.position, own.far.attributes.position);
  assert.notEqual(own.near.attributes.position, shared.near.attributes.position);
  for (const level of ['near', 'middle', 'far']) {
    assert.equal(own[level].index, shared[level].index);
    assert.deepEqual(own[level].drawRange, shared[level].drawRange);
    for (const name of ['normal', 'uv', 'pattern', 'skinIndex', 'skinWeight']) assert.equal(own[level].attributes[name], shared[level].attributes[name], name);
    assert.equal(own[level].userData.soleVertices, shared[level].userData.soleVertices);
  }
});

test('shaped again he is only what he is now', async () => {
  const { shapeBody, figureOf, shared, make } = await studio(), own = make({ height: 200, weight: 105, build: 'broad' }), slim = { height: 172, weight: 62, build: 'slim' };
  shapeBody(own, shared, figureOf(slim));
  assert.deepEqual(own.near.attributes.position.array, make(slim).near.attributes.position.array);
});

test('a man who is changed while he is looked at is only what he is now', async () => {
  const { runtime } = await sceneFixture(), { giveStature, shapeFootballer, figureOf } = await loadScene(), { shared, make } = await studio();
  const kit = { shirt: '#123a8c', trim: '#ffffff', stripe: '#ffffff', stripes: 0 }, dressed = (key, stature) => {
    const actor = runtime.addPlayer({ key, id: key, side: 'user', no: 9, role: 'ST', kit });
    return Object.assign(actor, { own: giveStature(actor, shared, stature) });
  };
  const slim = { height: 172, weight: 62, build: 'slim' }, changed = dressed('changed', { height: 199, weight: 101, build: 'broad' }), slimOne = dressed('slim', slim);
  shapeFootballer(changed, slim);
  assert.deepEqual(changed.own.near.attributes.position.array, make(slim).near.attributes.position.array);
  assert.ok(Math.abs(changed.model.scale.y - figureOf(slim).scale) < 1e-12);
  for (const bone of ['LeftArm', 'RightArm', 'Head']) {
    assert.deepEqual(changed.bones[bone].position.toArray(), slimOne.bones[bone].position.toArray(), bone);
    assert.deepEqual(changed.bones[bone].scale.toArray(), slimOne.bones[bone].scale.toArray(), bone);
  }
});
