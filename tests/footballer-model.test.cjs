/* The detailed footballer: what the baked assets promise the match scene (skeleton, levels of detail, the layers faces
   are painted from), the heads made from them, and the small decisions round them (lettering colours, sharpness, where
   the light aims). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadScene, sceneFixture } = require('./support/simulation-scene.cjs');

const models = path.join(__dirname, '../src/assets/models');
const readModel = name => JSON.parse(fs.readFileSync(path.join(models, name), 'utf8'));
const footballer = '../src/core/presentation/footballer/';
const rig = readModel('footballer-rig.json');
const readData = name => JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data', name), 'utf8'));
const { renderer: { minimumPixelRatio }, footballer: { detailHeights, face: { eyeColors } }, matchIntro } = readData('match-sim-view.json');
const { clubs } = readData('clubs.json');
const { faces: readyMade } = readData('player-faces.json'), { choices } = readData('face-recipe.json');

async function readBody() {
  const { decodeBody } = await import(`${footballer}body-model.js`);
  return decodeBody(readModel('footballer-body.json'));
}

async function readHeads(faces = readyMade.map((_, face) => face)) {
  const { headDecoder } = await loadScene();
  return faces.map(headDecoder(readModel('footballer-heads.json')));
}

function assertDrawable({ index, attributes: { position, normal, skinIndex, skinWeight } }, bones) {
  for (const value of position.array) assert.ok(Number.isFinite(value));
  for (const vertex of index.array) assert.ok(vertex < position.count);
  assert.equal(normal.count, position.count);
  assert.ok(Math.max(...skinIndex.array) < bones);
  for (let vertex = 0; vertex < skinWeight.count; vertex++) {
    const sum = [0, 1, 2, 3].reduce((total, slot) => total + skinWeight.array[vertex * 4 + slot], 0);
    assert.equal(sum, 255, 'the four weights of a vertex add up to one');
  }
}

test('the body is bound to the animation skeleton and stands on the grass in it', async () => {
  const body = await readBody();
  assert.deepEqual(body.bones, rig.bones.map(([name]) => name));
  assert.equal(body.inverses.length, body.bones.length);
  assertDrawable(body.near, body.bones.length);
  body.near.computeBoundingBox();
  const { min, max } = body.near.boundingBox;
  assert.ok(min.y > -.01 && min.y < .03, `soles at ${min.y}`);
  assert.ok(max.y > 1.45 && max.y < 1.62, `collar at ${max.y}`);
});

test('three levels of detail: each costs under half of the next, and none casts more than the distant shadow', async () => {
  const body = await readBody(), [head] = await readHeads();
  const triangles = level => (body[level].drawRange.count + head[level].drawRange.count) / 3;
  assert.ok(triangles('near') < 21000);
  assert.ok(triangles('middle') < triangles('near') * .5, `${triangles('middle')} of ${triangles('near')}`);
  assert.ok(triangles('far') < triangles('middle') * .6, `${triangles('far')} of ${triangles('middle')}`);
  for (const { near, middle, far } of [body, head]) for (const level of [near, middle]) {
    const { distantIndices } = level.userData;
    assert.equal(distantIndices, far.drawRange.count);
    assert.deepEqual(level.index.array.slice(0, distantIndices), far.index.array);
    assert.equal(level.drawRange.start + level.drawRange.count, level.index.count);
  }
});

test('the level follows the height on screen and does not flicker at its edge', async () => {
  const { updateRosterDetail } = await import('../src/core/presentation/sim/roster-model-detail.js'), THREE = await import('three');
  const levels = ['far', 'middle', 'near'].map(name => ({ body: `${name} body`, head: `${name} head` }));
  const models = { levels, level: 0, heights: detailHeights, surface: {}, lining: {}, hair: {} }, player = { body: { userData: { portraitDetail: models } }, model: { position: new THREE.Vector3(), scale: new THREE.Vector3(1, 1, 1) } };
  const camera = new THREE.PerspectiveCamera(90), renderer = { domElement: { height: 1000 } };
  const seenAt = height => {
    camera.position.set(0, 0, 1.8 * 500 / height);
    updateRosterDetail({ runtime: { players: [player] }, camera, renderer });
    return [player.body.geometry, models.surface.geometry, models.hair.visible];
  };
  assert.deepEqual(seenAt(60), ['far body', 'far head', false]);
  assert.deepEqual(seenAt(120), ['far body', 'far head', false]);
  assert.deepEqual(seenAt(200), ['middle body', 'middle head', false]);
  assert.deepEqual(seenAt(120), ['middle body', 'middle head', false], 'between the two edges it stays');
  assert.deepEqual(seenAt(700), ['near body', 'near head', true]);
  assert.deepEqual(seenAt(300), ['near body', 'near head', true]);
  assert.deepEqual(seenAt(40), ['far body', 'far head', false]);
});

test('the keeper is lifted by boot points of both feet, not by the whole mesh', async () => {
  const { near, far } = await readBody();
  const soles = near.userData.soleVertices, { position } = near.attributes;
  assert.equal(far.userData.soleVertices, soles);
  assert.ok(soles.length > 20 && soles.length < 160, `${soles.length} points`);
  for (const side of [-1, 1]) assert.ok(soles.some(vertex => position.getX(vertex) * side > .05));
});

test('every face has a head of its own, made from one mesh', async () => {
  const heads = await readHeads();
  assert.equal(new Set(heads.map(({ near }) => near.attributes.position.array.join())).size, readyMade.length);
  for (const { near, far, colors } of heads) {
    assertDrawable(near, rig.bones.length);
    assert.equal(far.attributes.position, near.attributes.position, 'levels of detail share their vertices');
    assert.equal(near.attributes.uv, heads[0].near.attributes.uv, 'and all heads the places of their skin in the picture');
    for (const color of Object.values(colors)) assert.ok(color.every(value => value > 0 && value < 1));
  }
});

// the edges of a mesh that belong to one triangle only, as the points they join
function openEdges({ index, drawRange: { start }, attributes: { position } }) {
  const point = vertex => [0, 1, 2].map(axis => position.array[vertex * 3 + axis].toFixed(5)).join(), edges = new Map();
  for (let corner = start; corner < index.count; corner += 3) for (let side = 0; side < 3; side++) {
    const ends = [index.array[corner + side], index.array[corner + (side + 1) % 3]].map(point).sort().join(' ');
    edges.set(ends, (edges.get(ends) ?? 0) + 1);
  }
  return [...edges].filter(([, triangles]) => triangles === 1).map(([ends]) => ends.split(' ')[0].split(',').map(Number));
}

test('nothing shows through a face: only the neck, the eyeballs and the lashes are open', async () => {
  const [{ near, middle, far }] = await readHeads([17]);
  for (const level of [near, middle, far]) {
    const lips = openEdges(level).filter(([x, y, z]) => Math.abs(x) < .03 && y > 1.6 && y < 1.645 && z > .07);
    assert.deepEqual(lips, [], 'the mouth is closed');
  }
});

test('the eyes stay where the camera looks, whatever the shape of the head', async () => {
  const heads = await readHeads(), eyes = ({ near: { attributes: { position } } }) => position.array.slice(-222 * 3, -52 * 3);
  const middle = head => { const points = eyes(head); return [1, 2].map(axis => points.filter((_, at) => at % 3 === axis).reduce((sum, value) => sum + value, 0) / (points.length / 3)); };
  const places = heads.map(middle);
  for (const [y, z] of places) assert.ok(Math.abs(y - places[0][0]) < .002 && Math.abs(z - places[0][1]) < .004, `${y}, ${z}`);
});

function sizeOf(sheet) {
  const bytes = fs.readFileSync(path.join(models, 'faces', `${sheet}.webp`));
  assert.equal(bytes.toString('latin1', 12, 16), 'VP8 ', `${sheet} is a plain WebP picture`);
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

test('there is a sheet of layers for all hair, beards, brows and eyes that can be chosen, and no other', () => {
  const grown = choices.beard.slice(choices.beard.indexOf('shadow') + 1), sheets = [...choices.hair.map(hair => `hair-${hair}`), ...grown.map(beard => `beard-${beard}`), 'brow', 'eyes', 'skin'];
  assert.deepEqual(fs.readdirSync(path.join(models, 'faces')).sort(), sheets.map(sheet => `${sheet}.webp`).sort());
  // columns and rows of tiles, each as large as the part of the picture it covers
  for (const sheet of sheets.filter(name => name.startsWith('hair-'))) assert.deepEqual(sizeOf(sheet), [3 * 512, 2 * 320], sheet);
  for (const sheet of sheets.filter(name => name.startsWith('beard-'))) assert.deepEqual(sizeOf(sheet), [3 * 368, 2 * 252], sheet);
  assert.deepEqual(sizeOf('brow'), [5 * 192, choices.browShape.length * 48]);
  assert.deepEqual(sizeOf('skin'), [4 * 512, 4 * 512]);
  assert.equal(eyeColors, choices.eyes.length);
  assert.deepEqual(sizeOf('eyes'), [eyeColors * 64, 64]);
});

test('an actor wears his player\'s face; an extra of a staged scene has a steady one by his name', async () => {
  const { rosterFace } = await loadScene(), extra = { id: 'st1', name: 'Rakip' };
  assert.equal(rosterFace({ id: 6, name: 'Burak', wornFace: 0 }), 0);
  // the runtime keeps the way he looks in actor.face, which is not whose head he wears
  assert.equal(rosterFace({ ...extra, face: 3, role: 'GK', no: 99 }), rosterFace(extra));
});

// how far the roots of the loose hair are from the nearest point of the head, in millimetres
function rootDistances({ near, hair }) {
  const { position, strand } = hair.cards.attributes, { position: skin } = near.attributes, distances = [];
  // a card runs from its root (0 along the strand) to its tip (1), two vertices at a time
  let tip = 0;
  while (strand.getY(tip) < 1) tip++;
  for (let root = 0; root < position.count; root += tip + 2) {
    let nearest = Infinity;
    for (let vertex = 0; vertex < skin.count; vertex++) nearest = Math.min(nearest, Math.hypot(...[0, 1, 2].map(axis => position.array[root * 3 + axis] - skin.array[vertex * 3 + axis])));
    distances.push(nearest * 1000);
  }
  return distances;
}

test('loose hair grows from the head it belongs to, however wide or long that is', async () => {
  const { writeRecipe, readRecipe } = await loadScene(), look = readRecipe(readyMade[7]);
  const wide = writeRecipe({ ...look, headWidth: 1, headLength: 1, forehead: 1 }), slim = writeRecipe({ ...look, headWidth: -1, headLength: -1, forehead: -1 });
  const [usual, ...others] = (await readHeads([7, wide, slim])).map(head => rootDistances(head).sort((a, b) => a - b).at(-20));
  for (const distance of others) assert.ok(distance < usual + 2, `${distance} mm, usually ${usual}`);
});

test('where the hairline has gone back no loose hair is left', async () => {
  const { writeRecipe, readRecipe } = await loadScene(), look = readRecipe(readyMade[7]);
  const [young, old] = await readHeads([0, 63].map(balding => `${writeRecipe({ ...look, hairline: 0, balding: balding / 63 })}@40`));
  const standing = ({ hair }) => { let cards = 0; const { array } = hair.cards.attributes.position; for (let at = 1; at < array.length; at += 3) cards += Number(array[at] > 1); return cards; };
  assert.ok(standing(old) < standing(young) * .97 && standing(old) > standing(young) * .5, `${standing(old)} of ${standing(young)}`);
  assert.equal(old.hair.cards.attributes.normal, young.hair.cards.attributes.normal, 'heads of one style share what they can');
});

test('shirt lettering always reads: the second colour on a plain shirt, an outline on a patterned one', async () => {
  const { letteringColors } = await loadScene();
  const lightness = color => parseInt(color.slice(1, 3), 16) + parseInt(color.slice(3, 5), 16) + parseInt(color.slice(5, 7), 16);
  assert.equal(letteringColors({ shirt: '#123a8c', stripe: '#f2f2f0' }).ink, '#f2f2f0');
  const sameTone = letteringColors({ shirt: '#f3c623', stripe: '#f0c020' }).ink;
  assert.ok(lightness(sameTone) < 200, 'a dark ink replaces a second colour that would vanish');
  const striped = letteringColors({ shirt: '#0f6b43', stripe: '#ffffff', stripes: 1 });
  assert.ok(striped.outline && striped.outline !== striped.ink);
});

test('every club prints its plain shirt in its own second colour', async () => {
  const { letteringColors } = await loadScene();
  for (const { name, colors: [shirt, stripe] } of clubs) assert.equal(letteringColors({ shirt, stripe }).ink, stripe, name);
});

async function guardedPhone(frameTime) {
  const { createResolutionGuard } = await loadScene();
  const phone = { ratio: 2, now: 0 };
  const guard = createResolutionGuard({ getPixelRatio: () => phone.ratio, setPixelRatio: value => { phone.ratio = value; } });
  phone.play = frames => { for (let frame = 0; frame < frames; frame++) guard(phone.now += frameTime(phone.ratio)); };
  return phone;
}

test('a phone that cannot keep up gives up sharpness until it can, and no further', async () => {
  const phone = await guardedPhone(ratio => ratio > 1.5 ? 33 : 17);
  phone.play(2000);
  assert.equal(phone.ratio, 1.5);
  const weak = await guardedPhone(ratio => 20 + ratio * 12);
  weak.play(2000);
  assert.equal(weak.ratio, minimumPixelRatio);
  assert.ok(minimumPixelRatio >= 1.5, 'the match stays at least as sharp as release 0.36.0 drew it');
});

test('a fluent picture, a pause and a phone held at 30 frames a second keep their sharpness', async () => {
  const fluent = await guardedPhone(() => 16.7);
  fluent.play(1000);
  assert.equal(fluent.ratio, 2);
  const paused = await guardedPhone(() => 900);
  paused.play(1000);
  assert.equal(paused.ratio, 2);
  const batterySaver = await guardedPhone(() => 33.3);
  batterySaver.play(2000);
  assert.equal(batterySaver.ratio, 2, 'a smaller picture did not help, so the full one came back');
});

test('light and close grass follow the point of the pitch the camera looks at', async () => {
  const { pictureFocus } = await loadScene(), THREE = await import('three');
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(4, 10, 20);
  camera.lookAt(4, 0, 0);
  camera.updateMatrixWorld();
  const focus = pictureFocus(camera);
  assert.ok(Math.abs(focus.x - 4) < 1e-6 && Math.abs(focus.z) < 1e-6 && focus.y === 0);
  camera.lookAt(4, 40, 0);
  camera.updateMatrixWorld();
  assert.ok(Number.isFinite(pictureFocus(camera).length()), 'a camera that looks at the sky still has a focus');
});

test('the captains reach each other: their palms meet between them at handshake height', async () => {
  const { api, runtime, THREE } = await sceneFixture(), { handshakeGap, handshakeZ, handshakePalm: grip } = matchIntro.lineup;
  const kit = api.simulationSceneKit({ primaryColor: '#228244', secondaryColor: '#ffffff' }, { slot: 'ST' });
  const palms = [-1, 1].map(side => {
    const captain = { id: side, introCaptain: true, position: new THREE.Vector3(side * handshakeGap, 0, handshakeZ) };
    const actor = runtime.addPlayer({ id: side, key: String(side), side: 'user', no: 10, role: 'ST', kit });
    runtime.place(actor, captain.position, -side * Math.PI / 2);
    actor.model.position.copy(captain.position);
    actor.model.rotation.y = actor.heading = -side * Math.PI / 2;
    actor.A.idle.setEffectiveWeight(1);
    actor.mixer.setTime(.3);
    actor.model.updateMatrixWorld(true);
    api.poseOpeningCaptains(runtime, [captain], (grip.reachEnd + grip.releaseStart) / 2);
    const hand = actor.bones.RightHand, palm = new THREE.Vector3(-grip.spacing / 2, 0, 0);
    return palm.applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())).add(hand.getWorldPosition(new THREE.Vector3()));
  });
  assert.ok(palms[0].distanceTo(palms[1]) < .045, `palms ${(palms[0].distanceTo(palms[1]) * 100).toFixed(1)} cm apart`);
  assert.ok(palms.every(({ x, y }) => Math.abs(x) < .04 && Math.abs(y - grip.height) < .06));
});
