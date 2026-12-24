// The fictional heads: one shared mesh in three levels of detail, own vertices, skin picture and hair per identity.
import { BufferAttribute, NoColorSpace, SRGBColorSpace, Texture, TextureLoader } from 'three';
import { levelsOfDetail, loadJson, scaled, unpack } from './body-model.js';

function spreadWedges(values, wedges) {
  const spread = new values.constructor(wedges.length * 3);
  wedges.forEach((vertex, wedge) => {
    for (let axis = 0; axis < 3; axis++) spread[wedge * 3 + axis] = values[vertex * 3 + axis];
  });
  return spread;
}

function placed(values, { origin, unit }) {
  return scaled(values, unit).map((value, index) => value + origin[index % 3]);
}

function headGeometries(asset, shared, face) {
  const positions = placed(unpack(face.positions, Int16Array), asset);
  return levelsOfDetail({ ...shared.attributes,
    position: new BufferAttribute(spreadWedges(positions, shared.wedges), 3),
    normal: new BufferAttribute(spreadWedges(unpack(face.normals, Int8Array), shared.wedges), 3, true) }, asset);
}

function decodeHair(asset, hair) {
  if (!hair) return null;
  return { ...hair, roots: placed(unpack(hair.roots, Int16Array), asset), steps: scaled(unpack(hair.steps, Int8Array), asset.step),
    tones: unpack(hair.tones, Uint8Array), normals: unpack(hair.normals, Int8Array) };
}

/* A match wears at most half of the heads, so each is decoded when the first player puts it on. */
export function headDecoder(asset) {
  const wedges = unpack(asset.wedges, Uint16Array);
  const shared = { wedges,
    attributes: { uv: new BufferAttribute(unpack(asset.uvs, Uint16Array), 2, true),
      skinIndex: new BufferAttribute(spreadFour(unpack(asset.skinIndices, Uint8Array), wedges), 4),
      skinWeight: new BufferAttribute(spreadFour(unpack(asset.skinWeights, Uint8Array), wedges), 4, true) } };
  const decode = (face, index) => ({ index, tone: face.tone, hair: decodeHair(asset, face.hair), ...headGeometries(asset, shared, face) });
  const heads = new Map();
  return index => {
    if (!heads.has(index)) heads.set(index, decode(asset.faces[index], index));
    return heads.get(index);
  };
}

function spreadFour(values, wedges) {
  if (values.length === wedges.length * 4) return values;
  const spread = new Uint8Array(wedges.length * 4);
  wedges.forEach((vertex, wedge) => spread.set(values.subarray(vertex * 4, vertex * 4 + 4), wedge * 4));
  return spread;
}

let loaded;
export function loadFootballerHeads() {
  loaded ??= loadJson(new URL('../../../assets/models/footballer-heads.json', import.meta.url), 'Footballer heads').then(headDecoder);
  return loaded;
}

const loader = new TextureLoader(), skins = new Map(), listeners = new Set();
let awaited = 0;
const pictureUrl = name => new URL(`../../../assets/models/faces/${name}.webp`, import.meta.url).href;

// A paused match draws no frames of its own: whoever shows it asks here to draw again once the faces have arrived.
export function onHeadPictures(listener) { listeners.add(listener); }

// The two pictures of a head load after it is on the pitch. Until `ready` is 1 it shows its plain skin tone.
export function headPictures(index) {
  if (!skins.has(index)) skins.set(index, loadPictures(`face-${String(index).padStart(2, '0')}`));
  return skins.get(index);
}

// Gives back the graphics memory of a face nobody on screen wears any more; worn again, it is sent there again.
export function releaseHeadPictures(index) {
  const { color, relief } = headPictures(index);
  color.dispose();
  relief.dispose();
}

function announceArrival() {
  awaited--;
  if (!awaited) for (const listener of listeners) listener();
}

function loadPictures(name) {
  const ready = { value: 0 };
  awaited++;
  const settings = { color: { colorSpace: SRGBColorSpace, anisotropy: 4 }, relief: { colorSpace: NoColorSpace, anisotropy: 2 } };
  const pictures = { color: loader.loadAsync(pictureUrl(name)), relief: loader.loadAsync(pictureUrl(`${name}-relief`)) };
  const textures = { ready, color: new Texture(), relief: new Texture() };
  Promise.all(Object.entries(pictures).map(async ([kind, picture]) => {
    Object.assign(textures[kind], settings[kind], { image: (await picture).image, needsUpdate: true });
  })).then(() => { ready.value = 1; }).finally(announceArrival);
  return textures;
}
