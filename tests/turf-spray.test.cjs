const test = require('node:test');
const assert = require('node:assert/strict');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { strikeFixture, manualControl } = require('./support/strike.cjs');
const { captureFrame } = require('./support/strike-film.cjs');
const { turfSpray: settings } = require('../src/data/match-sim-view.json');

// A shot hit hard along the grass tears a little of it out. It is drawn from the contact alone, live and in the replay.
const HARD = { action: 'shot', request: { action: 'shot', power: 1, x: 1, y: 0 } };
const CONTACT = { type: 'shot', time: 12.34, fromPos: { x: 30, y: 4 }, toPos: { x: 52.5, y: 1 }, power: 29, height: 0 };

async function spray(contact) {
  const { THREE, api } = await sceneFixture(), scene = new THREE.Scene(), turf = api.createTurfSpray(scene), [mesh] = scene.children;
  if (contact) turf.observe({ physicsTime: contact.time, contacts: [contact] });
  const places = time => {
    turf.paint(time);
    if (!mesh.visible) return [];
    return Array.from({ length: mesh.count }, (_, index) => {
      const matrix = new THREE.Matrix4(), place = new THREE.Vector3();
      mesh.getMatrixAt(index, matrix);
      return place.setFromMatrixPosition(matrix);
    });
  };
  return { turf, places, THREE };
}

test('a hard shot throws grass up from where the ball lay, along its path, and it falls back onto the pitch', async () => {
  const { places, THREE } = await spray(CONTACT), lay = new THREE.Vector3(30, 0, 4);
  assert.ok(places(CONTACT.time).every(place => place.distanceTo(lay) < 0.2), 'it starts at the ball');
  const flying = places(CONTACT.time + 0.15), middle = flying.reduce((sum, place) => sum.add(place), new THREE.Vector3()).divideScalar(flying.length);
  assert.ok(Math.max(...flying.map(place => place.y)) > 0.1, 'it flies');
  assert.ok(middle.x > lay.x + 0.1 && middle.x < lay.x + 1.5, 'it goes a little way after the ball');
  const lying = places(CONTACT.time + settings.lifeSeconds - 0.01);
  assert.ok(lying.every(place => place.y >= 0 && place.y < 0.05), 'it lies on the grass at the end');
  assert.deepEqual(places(CONTACT.time + settings.lifeSeconds + 0.01), []);
});

test('a hard shot of a real match does it too: the picture gets what it needs of the contact', async () => {
  const fixture = strikeFixture({ position: { x: 30, y: 0 } }), { api, simulation } = fixture;
  api.stepSimulation(simulation, undefined, manualControl(fixture, HARD));
  for (let step = 0; step < 8; step++) api.stepSimulation(simulation, undefined, manualControl(fixture, {}));
  const contact = captureFrame(simulation).contacts.find(({ type }) => type === 'shot'), { places } = await spray(contact);
  assert.ok(places(contact.time + 0.1).length > 0, `the shot leaves at ${contact.power} m/s`);
});

test('the slow-motion replay shows the same grass at the same moment, and none before the contact', async () => {
  const { places } = await spray(CONTACT), live = places(CONTACT.time + 0.2);
  assert.deepEqual(places(CONTACT.time - 0.1), []);
  assert.deepEqual(places(CONTACT.time + 0.2), live);
});

for (const [name, change] of Object.entries({ 'a soft shot': { power: settings.minimumPower - 1 }, 'a volley': { height: 0.6 }, 'a pass': { type: 'pass' } }))
  test(`${name} leaves the grass alone`, async () => {
    const contact = { ...CONTACT, ...change }, { places } = await spray(contact);
    assert.deepEqual(places(contact.time + 0.1), []);
  });

test('a new match starts with clean grass', async () => {
  const { turf, places } = await spray(CONTACT);
  turf.reset();
  assert.deepEqual(places(CONTACT.time + 0.1), []);
});
