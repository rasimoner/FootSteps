// Loose hair over the painted hair of a close head. The asset holds guide strands; each carries a few narrow cards
// that turn to the camera, and the card's shader draws separate strands on it (hair-lighting.js).
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshLambertMaterial } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { R } from '../../random.js';
import { lightHair } from './hair-lighting.js';

const { footballer: MODEL } = SIM_VIEW_DATA;
const settings = MODEL.hair;

function guidePoints(hair, guide) {
  const points = [[0, 1, 2].map(axis => hair.roots[guide * 3 + axis])], steps = hair.points - 1;
  for (let step = 0; step < steps; step++) {
    points.push(points[step].map((value, axis) => value + hair.steps[(guide * steps + step) * 3 + axis]));
  }
  return points;
}

function neighbour(points, random) {
  const shift = reach => [0, 0, 0].map(() => (random() - .5) * reach);
  const root = shift(settings.spread), tip = shift(settings.tangle);
  return points.map((point, index) => {
    const along = index / (points.length - 1);
    return point.map((value, axis) => value + root[axis] + tip[axis] * along);
  });
}

function writeCard({ points, normal, tone, seed }, target) {
  const last = points.length - 1;
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)], after = points[Math.min(last, index + 1)];
    for (const side of [-1, 1]) {
      target.position.push(...point);
      target.normal.push(...normal);
      target.along.push(...after.map((value, axis) => value - before[axis]));
      target.strand.push(side, index / last, tone, seed);
    }
    if (index === last) return;
    const start = target.position.length / 3 - 2;
    target.index.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
  });
}

function hairGeometry(hair) {
  const target = { position: [], normal: [], along: [], strand: [], index: [] }, random = R(settings.seed);
  for (let guide = 0; guide < hair.tones.length; guide++) {
    const points = guidePoints(hair, guide), normal = [0, 1, 2].map(axis => hair.normals[guide * 3 + axis] / 127);
    for (let child = 0; child < settings.children; child++) {
      writeCard({ points: child ? neighbour(points, random) : points, normal, seed: random(), tone: hair.tones[guide] / 255 }, target);
    }
  }
  const geometry = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['along', 3], ['strand', 4]]) {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(target[name]), size));
  }
  return geometry.setIndex(target.index);
}

const grown = new Map();
export function hairCards(face) {
  if (!grown.has(face.index)) grown.set(face.index, hairGeometry(face.hair));
  return grown.get(face.index);
}

export function createHairMaterial(hair) {
  const material = new MeshLambertMaterial({ side: DoubleSide, alphaToCoverage: true });
  const uniforms = { hairColor: { value: new Color().fromArray(hair.color) }, cardWidth: { value: settings.width },
    curl: { value: Number(hair.curly) } };
  material.onBeforeCompile = shader => { Object.assign(shader.uniforms, uniforms); lightHair(shader); };
  material.customProgramCacheKey = () => 'footballer-hair';
  material.userData.outlineParameters = { visible: false };
  return material;
}
