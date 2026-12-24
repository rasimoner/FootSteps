// The shared footballer body: one skinned kit, limbs and boots mesh in three levels of detail.
// Folds and occlusion are baked into the surface atlas, colours are computed per pixel (kit-material.js).
import { BufferAttribute, BufferGeometry, Matrix4, Skeleton, TextureLoader, NoColorSpace } from 'three';

const metres = 1 / 10000, patternUnits = 1 / 1500, fieldUnits = 1 / 100;

export function unpack(value, Type) {
  const bytes = Uint8Array.from(atob(value), character => character.charCodeAt(0));
  return new Type(bytes.buffer);
}

export const scaled = (values, scale) => Float32Array.from(values, value => value * scale);

function levelOfDetail(attributes, distant, own) {
  const geometry = new BufferGeometry(), index = own === distant ? own : Uint16Array.from([...distant, ...own]);
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.setDrawRange(index.length - own.length, own.length);
  geometry.userData.distantIndices = distant.length;
  return geometry;
}

// Levels share their vertices. Each also holds the distant triangles, which are enough for its shadow.
export function levelsOfDetail(attributes, asset) {
  const [near, middle, far] = [asset.near, asset.middle, asset.far].map(indices => unpack(indices, Uint16Array));
  return { near: levelOfDetail(attributes, far, near), middle: levelOfDetail(attributes, far, middle), far: levelOfDetail(attributes, far, far) };
}

export function decodeBody(asset) {
  const attributes = {
    position: new BufferAttribute(scaled(unpack(asset.positions, Int16Array), metres), 3),
    normal: new BufferAttribute(unpack(asset.normals, Int8Array), 3, true),
    uv: new BufferAttribute(unpack(asset.uvs, Uint16Array), 2, true),
    pattern: new BufferAttribute(scaled(unpack(asset.pattern, Int16Array), patternUnits), 3),
    fields: new BufferAttribute(scaled(unpack(asset.fields, Int8Array), fieldUnits), 2),
    part: new BufferAttribute(unpack(asset.parts, Uint8Array), 1),
    skinIndex: new BufferAttribute(unpack(asset.skinIndices, Uint8Array), 4),
    skinWeight: new BufferAttribute(unpack(asset.skinWeights, Uint8Array), 4, true),
  };
  const levels = levelsOfDetail(attributes, asset), soles = soleVertices(levels.far);
  for (const level of Object.values(levels)) level.userData.soleVertices = soles;
  return { ...levels, bones: asset.bones, inverses: decodeInverses(asset.inverses) };
}

const bootPart = 4, soleHeight = .035;

// The few boot points that can touch the grass; the keeper's pose is lifted until none of them is below it.
function soleVertices({ index, attributes: { position, part } }) {
  const used = new Set(index.array);
  return [...used].filter(vertex => part.getX(vertex) === bootPart && position.getY(vertex) < soleHeight);
}

function decodeInverses(value) {
  const numbers = unpack(value, Float32Array), inverses = [];
  for (let start = 0; start < numbers.length; start += 16) inverses.push(new Matrix4().fromArray(numbers, start));
  return inverses;
}

// The body was modelled standing with its arms down, so it brings its own bind pose for the animation skeleton.
export function bodySkeleton(model, bones) {
  return new Skeleton(model.bones.map(name => bones[name]), model.inverses.map(inverse => inverse.clone()));
}

export async function loadJson(url, subject) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${subject} could not be loaded.`);
  return response.json();
}

export async function loadSurface(url) {
  const texture = await new TextureLoader().loadAsync(url.href);
  texture.colorSpace = NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

let loaded;
export function loadFootballerBody() {
  loaded ??= Promise.all([
    loadJson(new URL('../../../assets/models/footballer-body.json', import.meta.url), 'Footballer body'),
    loadSurface(new URL('../../../assets/models/footballer-surface.webp', import.meta.url)),
  ]).then(([asset, surfaceMap]) => ({ ...decodeBody(asset), surfaceMap }));
  return loaded;
}
