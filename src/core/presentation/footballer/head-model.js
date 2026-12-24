// The fictional heads: one shared mesh in three levels of detail; each player's own form, hair and colours.
import { BufferAttribute } from 'three';
import { lookOf } from '../../players/face-look.js';
import { decodeLevels, levelsOfDetail, loadJson, scaled, unpack } from './body-model.js';
import { faceColors } from './face-colors.js';
import { hairCards } from './hair-cards.js';
import { decodeShapes, shapeHead } from './head-shape.js';

function spreadWedges(values, wedges) {
  const spread = new values.constructor(wedges.length * 3);
  wedges.forEach((vertex, wedge) => {
    for (let axis = 0; axis < 3; axis++) spread[wedge * 3 + axis] = values[vertex * 3 + axis];
  });
  return spread;
}

function spreadFour(values, wedges) {
  if (values.length === wedges.length * 4) return values;
  const spread = new Uint8Array(wedges.length * 4);
  wedges.forEach((vertex, wedge) => spread.set(values.subarray(vertex * 4, vertex * 4 + 4), wedge * 4));
  return spread;
}

const PLAIN = { african: 0, asian: 0, folds: 0, crooked: 0, form: 'oval', formStrength: 0, heaviness: 0, muscle: 0, beard: 'none', bare: 0 };

function decodeStrands({ strands }, asset) {
  if (!strands) return null;
  const roots = scaled(unpack(strands.roots, Int16Array), asset.unit).map((value, index) => value + asset.origin[index % 3]);
  return { curly: strands.curly, points: strands.points, roots, steps: scaled(unpack(strands.steps, Int8Array), asset.step),
    tones: unpack(strands.tones, Uint8Array), normals: unpack(strands.normals, Int8Array), beside: unpack(strands.beside, Uint16Array) };
}

// the loose strands of each style, decoded when somebody first wears it
function strandStore(asset, shapes) {
  const styles = new Map();
  return hair => {
    if (!styles.has(hair)) {
      const strands = decodeStrands(asset.hair[hair], asset);
      styles.set(hair, strands && Object.assign(strands, { standing: shapeHead(shapes, { ...PLAIN, hair }).points }));
    }
    return styles.get(hair);
  };
}

export function headDecoder(asset) {
  const wedges = unpack(asset.wedges, Uint16Array), shapes = decodeShapes(asset, wedges), strandsOf = strandStore(asset, shapes), triangles = decodeLevels(asset);
  const shared = { uv: new BufferAttribute(unpack(asset.uvs, Uint16Array), 2, true),
    skinIndex: new BufferAttribute(spreadFour(unpack(asset.skinIndices, Uint8Array), wedges), 4),
    skinWeight: new BufferAttribute(spreadFour(unpack(asset.skinWeights, Uint8Array), wedges), 4, true) };
  return face => {
    const look = lookOf(face), { points, normals } = shapeHead(shapes, look), strands = strandsOf(look.hair), colors = faceColors(look);
    const levels = levelsOfDetail({ ...shared, position: new BufferAttribute(spreadWedges(points, wedges), 3),
      normal: new BufferAttribute(spreadWedges(normals, wedges), 3) }, triangles);
    return { face, look, colors, ...levels,
      hair: strands && { curly: strands.curly, colors, grey: look.grey, cards: hairCards({ strands, points, recede: shapes.recede, bare: look.bare }) } };
  };
}

let loaded;
export function loadFootballerHeads() {
  loaded ??= loadJson(new URL('../../../assets/models/footballer-heads.json', import.meta.url), 'Footballer heads').then(headDecoder);
  return loaded;
}
