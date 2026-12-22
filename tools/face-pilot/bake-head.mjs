/* Reproduce the offline prototype from the user-supplied futbolcu-yuzleri folder. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';

const fitY = -1.43, cropY = -1.55;
const round = value => Math.round(value * 100000) / 100000;
const unit = value => Math.min(1, Math.max(0, value));

async function openFaceSource(source, identity) {
  const upstream = readFileSync(join(source, 'yuz-motoru.js'), 'utf8');
  const three = import.meta.resolve('three');
  const code = upstream.replace(/from ['"]three['"]/, `from '${three}'`);
  const { YuzMotoru } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  const face = Object.assign(Object.create(YuzMotoru.prototype), {
    K: JSON.parse(readFileSync(join(source, 'kafa.json'), 'utf8')), g: new THREE.Group(), kirpik: () => {}, killar: () => {},
  });
  face.veri();
  face.malzeme();
  const person = YuzMotoru.rastgele(identity?.tohum ?? 'OYUNCU07', identity?.koken ?? 'turkiye');
  if (!identity) {
    Object.assign(person, { sac: 'yan', sakal: 'golge', yas: 29 });
    person.a = { ...person.a, gozAcik: .16, kasAci: .09, kasYuk: .08 };
  }
  face.kur(person);
  return { face, person };
}

function toRigPositions(points) {
  const maxY = Math.max(...points.filter((_, index) => index % 3 === 1));
  const scale = .246 / (maxY - fitY);
  return { scale, transform: (x, y, z) => [x * scale * 1.065, 1.558 + (y - fitY) * scale, (z + .34) * scale] };
}

function browMask(x, y, z) {
  const width = (Math.abs(x) - .305) / .205;
  const arch = .197 + .061 * (1 - width ** 2) + .021 * width;
  // Clamp either axis before multiplication; outside both axes must never become positive.
  return unit(1 - width ** 4) * unit(1 - Math.abs(y - arch) / .078) * unit((z - .12) * 3.8);
}

function hairDefine(scalp, [x, y, z]) {
  const density = unit((scalp.yog(x, y, z) - .2) * 1.9);
  const part = Math.exp(-((x - .19 - z * .15) ** 2) * 86);
  const waves = Math.sin((x + .28 * z + .16 * y * y) * 45);
  return { density, part, waves };
}

function vertexStyle({ face, scalp, beard, skin, hair }, vertex) {
  const [x, y, z] = face.C1.slice(vertex * 3, vertex * 3 + 3);
  const shape = hairDefine(scalp, [x, y, z]);
  const stubble = beard.yog(x, y, z) * .22;
  const occlusion = face.m1[vertex * 4 + 1], ear = face.m1[vertex * 4];
  const color = skin.clone().lerp(new THREE.Color('#a86460'), Math.min(.25, ear * .22));
  const hairTone = hair.clone().multiplyScalar(1 + shape.waves * .12 + shape.part * .24);
  color.lerp(hairTone, shape.density).lerp(hair, stubble).multiplyScalar(.78 + occlusion * .22);
  const lip = Math.exp(-Math.pow((y + .66) / .065, 2)) * unit(1 - Math.pow(x / .24, 2)) * Number(z > .45);
  color.lerp(face.U.dudak.value, lip * .61).lerp(hair, browMask(x, y, z) * .9);
  return { color, shape };
}

function smoothJawJoin([x, y, z]) {
  const blend = unit((1.597 - y) / .034);
  const radius = Math.hypot(x / .049, (z - .007) / .046);
  const factor = 1 - blend * (1 - 1 / Math.max(radius, 1));
  return [x * factor, y, .007 + (z - .007) * factor];
}

function liftHair(position, { density, part, waves }) {
  const [x, y, z] = position;
  const lift = density * (.006 + .008 * unit((y - 1.69) * 11)) * (1 + waves * .2 - part * .45);
  return [x + x * 5 * lift, y + lift, z + z * 5 * lift];
}

function appendFaceTriangles(cropPoints, quads, mesh) {
  for (let start = 0; start < quads.length; start += 4) {
    const quad = Array.from(quads.slice(start, start + 4));
    if (quad.some(vertex => outsideNeck(cropPoints, vertex))) continue;
    const [a, b, c, d] = quad.map(mesh.index);
    mesh.indices.push(a, b, c, a, c, d);
  }
}

function outsideNeck(points, vertex) {
  const x = points[vertex * 3], y = points[vertex * 3 + 1];
  return y < cropY || (y < -1.08 && Math.abs(x) > .535);
}

function createMeshData(points, transform, colors) {
  const p = [], c = [], coordinates = new Map();
  const index = vertex => {
    if (coordinates.has(vertex)) return coordinates.get(vertex);
    const offset = p.length / 3;
    const { color, shape } = vertexStyle(colors, vertex);
    const position = transform(...points.slice(vertex * 3, vertex * 3 + 3));
    p.push(...smoothJawJoin(liftHair(position, shape)).map(round));
    c.push(...color.toArray().map(round));
    coordinates.set(vertex, offset);
    return offset;
  };
  return { positions: p, colors: c, indices: [], index };
}

function bakeFace({ face, person }, cropPoints) {
  const points = face.P.subarray(0, face.K.nb * 3), { scale, transform } = toRigPositions(points);
  const skin = face.U.ten2.value, hair = face.sr;
  const colors = { face, skin, hair, scalp: face.sacBilgi(person), beard: face.sakalBilgi(person) };
  const mesh = createMeshData(points, transform, colors);
  appendFaceTriangles(cropPoints ?? points, face.F0, mesh);
  const eyes = face.g.children.slice(2, 4).map(eye => ({
    p: transform(...eye.position.toArray()).map(round), r: round(eye.scale.x * scale),
  }));
  return { p: mesh.positions, c: mesh.colors, i: mesh.indices, eyes, tone: '#' + skin.getHexString(),
    hair: '#' + hair.getHexString(), iris: '#' + face.EU.iris.value.getHexString() };
}

const source = process.argv[2];
if (!source) throw new Error('Provide the unzipped futbolcu-yuzleri folder.');
if (process.argv.includes('--roster')) {
  const identities = JSON.parse(readFileSync(join(source, 'oyuncular.json'), 'utf8')).filter(identity => identity.tohum !== 'OYUNCU07');
  const packed = [];
  const { face: approved } = await openFaceSource(source);
  const cropPoints = approved.P.subarray(0, approved.K.nb * 3);
  for (const identity of identities) {
    const asset = bakeFace(await openFaceSource(source, identity), cropPoints);
    packed.push(packAsset(asset));
  }
  const indices = packed[0].i;
  if (packed.some(face => face.i !== indices)) throw new Error('The face bank must use one shared topology.');
  writeFileSync(new URL('../../src/assets/models/fictional-roster-bank.json', import.meta.url), JSON.stringify({ indices, faces: packed.map(({ i: _indices, ...face }) => face) }));
} else {
  const asset = bakeFace(await openFaceSource(source));
  writeFileSync(new URL('../../src/assets/models/fictional-head-pilot.json', import.meta.url), JSON.stringify(asset));
}

function encode(array) { return Buffer.from(array.buffer).toString('base64'); }
function packAsset({ p, c, i, ...appearance }) {
  return { ...appearance, p: encode(Int16Array.from(p, n => Math.round(n * 10000))),
    c: encode(Uint8Array.from(c, n => Math.round(unit(n) * 255))), i: encode(Uint16Array.from(i)) };
}
