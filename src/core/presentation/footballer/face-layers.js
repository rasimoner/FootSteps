// The shared layers every face is painted from: grey sheets of tiles for the skin, each hair style, each beard and the
// brows, and the pictures of the eyes (tools/build-face-layers.py makes them and says what each tile holds). They load
// when a face needs them.
import { LinearFilter, NearestFilter, NoColorSpace, RedFormat, TextureLoader } from 'three';
import FACE_RECIPE from '../../../data/face-recipe.json';

const { choices } = FACE_RECIPE;
// tiles are read texel by texel; `box` is the part of the picture a sheet covers: left, bottom, width and height
const tiled = { format: RedFormat, colorSpace: NoColorSpace, generateMipmaps: false, minFilter: NearestFilter, magFilter: NearestFilter };
const pictured = { colorSpace: NoColorSpace, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter };
export const PICTURE = 512;
export const BOXES = { hair: [0, 192, 512, 320], beard: [72, 24, 368, 252], brow: [160, 272, 192, 48] };

const loader = new TextureLoader(), sheets = new Map(), listeners = new Set();
let awaited = 0;
const sheetUrl = name => new URL(`../../../assets/models/faces/${name}.webp`, import.meta.url).href;

// A paused match draws no frames of its own: whoever shows it asks here to draw again once the faces have arrived.
export function onFaceLayers(listener) { listeners.add(listener); }

function announceArrival() {
  awaited--;
  if (!awaited) for (const listener of listeners) listener();
}

function load(name) {
  const sheet = { texture: null };
  awaited++;
  sheet.arrival = loader.loadAsync(sheetUrl(name)).then(texture => { sheet.texture = Object.assign(texture, name === 'eyes' ? pictured : tiled); }).finally(announceArrival);
  return sheet;
}

const hasSheet = beard => choices.beard.indexOf(beard) > choices.beard.indexOf('shadow');

function sheetsOf({ hair, beard }) {
  return { skin: 'skin', brow: 'brow', eyes: 'eyes', hair: `hair-${hair}`, ...hasSheet(beard) && { beard: `beard-${beard}` } };
}

function sheetsFor(look) {
  return Object.entries(sheetsOf(look)).map(([part, name]) => {
    if (!sheets.has(name)) sheets.set(name, load(name));
    return [part, sheets.get(name)];
  });
}

// The layers of this look by name, or null while some of them are still on their way.
export function layersOf(look) {
  const wanted = sheetsFor(look);
  return wanted.every(([, { texture }]) => texture) ? Object.fromEntries(wanted.map(([part, { texture }]) => [part, texture])) : null;
}

export const faceArrives = look => Promise.all(sheetsFor(look).map(([, { arrival }]) => arrival));

// Gives back the graphics memory of all sheets; the next face that is painted sends the ones it needs there again.
export function rest() {
  for (const { texture } of sheets.values()) texture?.dispose();
}
