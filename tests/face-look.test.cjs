/* How a face is written down (core/players/face-recipe.js), what it looks like at an age (face-look.js) and how the
   player editor changes one part of it (face-edit.js). */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

const g = loadGame({ quiet: true }), { api } = g;
const { parts, choices, reach, youngest } = g.json('FACE_RECIPE');
const plain = () => JSON.parse(JSON.stringify(api.readRecipe(api.faceRecipe(7))));
const madeAt = (age, look = {}) => api.writeRecipe({ ...plain(), looks: age - youngest, since: age - youngest, ...look });
const lookAt = (face, age) => JSON.parse(JSON.stringify(api.lookOf(api.wornFace(face, age))));

test('a face survives being written down, each part to within what an eye can tell', () => {
  const look = plain(), again = api.readRecipe(api.writeRecipe(look));
  assert.deepEqual(JSON.parse(JSON.stringify(again)), look);
  assert.equal(api.writeRecipe(look).length, parts.length);
  for (const [name, kind] of parts) if (kind !== 'choice') {
    const [lowest, highest] = kind === 'share' ? [0, 1] : [-reach, reach];
    for (const value of [lowest, .3, highest]) assert.ok(Math.abs(api.readRecipe(api.writeRecipe({ ...look, [name]: value }))[name] - value) < .021, `${name} ${value}`);
    assert.equal(api.readRecipe(api.writeRecipe({ ...look, [name]: 9 }))[name], highest, `${name} stays in its reach`);
  }
  for (const [name, listed] of Object.entries(choices)) for (const value of listed) assert.equal(api.readRecipe(api.writeRecipe({ ...look, [name]: value }))[name], value);
});

test('a recipe from before a part was added still reads: what is missing is the first of its kind', () => {
  const look = api.readRecipe(api.writeRecipe(plain()).slice(0, 53));
  assert.equal(look.hair, choices.hair[0]);
  assert.equal(look.headWidth, plain().headWidth);
});

test('a ready-made face is worn by its number, and as text by whoever has it', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(api.lookOf(12))), JSON.parse(JSON.stringify(api.lookOf(api.faceRecipe(12)))));
  assert.equal(api.wornFace(12, 24), `${api.faceRecipe(12)}@24`);
});

test('the years show: lines, a hairline that goes back and grey hairs, never the other way', () => {
  const face = madeAt(18, { hair: 'short', hairline: .1, balding: .8, greying: .9, beard: 'full' });
  const years = [18, 22, 26, 30, 34, 38].map(age => lookAt(face, age));
  for (const sign of ['folds', 'bare', 'grey']) {
    years.slice(1).forEach((look, at) => assert.ok(look[sign] >= years[at][sign], `${sign} at the ${at + 1}. step`));
    assert.ok(years.at(-1)[sign] > years[0][sign] + .15, sign);
  }
  assert.equal(years[2].grey, 0, 'nobody is grey at 26');
  assert.deepEqual([18, 19, 20].map(age => lookAt(face, age).beard), ['stubble', 'stubble', 'full']);
  assert.equal(lookAt(madeAt(16, { beard: 'full' }), 16).beard, 'shadow');
});

test('he stays himself: colours, hair and the bones of his face are the same all his life', () => {
  const face = madeAt(16), boy = lookAt(face, 16), man = lookAt(face, 38);
  for (const name of ['tone', 'eyes', 'hair', 'hairColor', 'browShape', 'eyeSpacing', 'noseWidth', 'noseHump', 'mouthWidth', 'headWidth', 'spots']) assert.equal(man[name], boy[name], name);
  assert.ok(man.jawWidth > boy.jawWidth && man.neckWidth > boy.neckWidth, 'but he grows up');
  assert.equal(lookAt(madeAt(25), 38).jawWidth, lookAt(madeAt(25), 25).jawWidth, 'a man is done growing');
});

test('a face older than its owner lets him catch up, and never grows younger', () => {
  const face = api.writeRecipe({ ...plain(), looks: 30 - youngest, since: 22 - youngest });
  assert.equal(lookAt(face, 22).folds, lookAt(madeAt(30), 30).folds, 'today he looks as he was made to');
  const folds = Array.from({ length: 17 }, (_, year) => lookAt(face, 22 + year).folds);
  folds.slice(1).forEach((value, at) => assert.ok(value >= folds[at]));
  assert.equal(lookAt(face, 36).folds, lookAt(madeAt(36), 36).folds, 'by then he is as old as he is');
});

test('hair combed over the forehead hides a hairline that goes back', () => {
  const look = { hairline: 1, balding: 1 };
  assert.ok(lookAt(madeAt(25, { ...look, hair: 'crew' }), 36).bare > .5);
  assert.equal(lookAt(madeAt(25, { ...look, hair: 'fringe' }), 36).bare, 0);
});

test('one part is changed at a time, and what is chosen is what is seen', () => {
  const man = { face: madeAt(27), age: 27 }, changed = api.withFacePart(man, 'hair', 'mohawk');
  assert.deepEqual(JSON.parse(JSON.stringify(api.readRecipe(changed))), { ...plain(), looks: 27 - youngest, since: 27 - youngest, hair: 'mohawk' });
  for (const value of [0, 37, 100]) assert.ok(Math.abs(api.facePart(api.withFacePart(man, 'noseWidth', value), 'noseWidth') - value) <= 1, `${value}`);
  const boy = { face: madeAt(17, { beard: 'none' }), age: 17 };
  assert.equal(lookAt(api.withFacePart(boy, 'beard', 'full'), 17).beard, 'full', 'even on a boy of 17');
  assert.ok(!api.isFacePart('weight') && !api.isFacePart('height') && !api.isFacePart('type'), 'a face has no part a body or a player goes by');
});
