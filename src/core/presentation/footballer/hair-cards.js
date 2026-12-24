// Loose hair over the painted hair of a close head. Every hair style holds guide strands; each carries a few narrow
// cards that turn to the camera, and the card's shader draws separate strands on it (hair-lighting.js). Heads with the
// same style share everything but where the cards stand.
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, MeshLambertMaterial, OneFactor, ZeroFactor } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { R } from '../../random.js';
import { lightHair } from './hair-lighting.js';
import { carriesLooseHair } from './head-shape.js';

const { footballer: MODEL } = SIM_VIEW_DATA;
const settings = MODEL.hair;

function guidePoints(strands, guide) {
  const points = [[0, 1, 2].map(axis => strands.roots[guide * 3 + axis])], steps = strands.points - 1;
  for (let step = 0; step < steps; step++) {
    points.push(points[step].map((value, axis) => value + strands.steps[(guide * steps + step) * 3 + axis]));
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

// the cards of a style as they stand on the plain head
function styleCards(strands) {
  const target = { position: [], normal: [], along: [], strand: [], index: [] }, random = R(settings.seed), guides = strands.tones.length;
  for (let guide = 0; guide < guides; guide++) {
    const points = guidePoints(strands, guide), normal = [0, 1, 2].map(axis => strands.normals[guide * 3 + axis] / 127);
    for (let child = 0; child < settings.children; child++) {
      writeCard({ points: child ? neighbour(points, random) : points, normal, seed: random(), tone: strands.tones[guide] / 255 }, target);
    }
  }
  const attributes = [['normal', 3], ['along', 3], ['strand', 4]].map(([name, size]) => [name, new BufferAttribute(new Float32Array(target[name]), size)]);
  const { length } = target.position;
  return { attributes, position: new Float32Array(target.position), index: new BufferAttribute(new (length > 0xffff * 3 ? Uint32Array : Uint16Array)(target.index), 1),
    perGuide: length / 3 / guides };
}

// `strands.standing` are the points of the plain head in this style: a guide moves as the skin beside it has moved
function placedCards({ strands, cards }, { points, recede, bare }) {
  const placed = cards.position.slice(), { beside, standing } = strands;
  beside.forEach((vertex, guide) => {
    const from = guide * cards.perGuide * 3, until = from + cards.perGuide * 3;
    if (!carriesLooseHair(recede[vertex], bare)) placed.fill(0, from, until);
    else for (let index = from; index < until; index++) placed[index] += points[vertex * 3 + index % 3] - standing[vertex * 3 + index % 3];
  });
  return placed;
}

const styles = new WeakMap();
export function hairCards({ strands, points, recede, bare }) {
  if (!styles.has(strands)) styles.set(strands, styleCards(strands));
  const cards = styles.get(strands), geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(placedCards({ strands, cards }, { points, recede, bare }), 3));
  for (const [name, attribute] of cards.attributes) geometry.setAttribute(name, attribute);
  return geometry.setIndex(cards.index);
}

// The alpha of a strand only says how many samples of a pixel it covers. Written as it is, it would leave holes in the
// canvas through which the page behind it shines.
const solid = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor };

export function createHairMaterial({ curly, colors, grey }) {
  const material = new MeshLambertMaterial({ side: DoubleSide, alphaToCoverage: true, ...solid });
  const uniforms = { hairColor: { value: new Color().fromArray(colors.hair) }, greyColor: { value: new Color().fromArray(colors.grey) }, greyShare: { value: grey },
    cardWidth: { value: settings.width }, curl: { value: Number(curly) } };
  material.onBeforeCompile = shader => { Object.assign(shader.uniforms, uniforms); lightHair(shader); };
  material.customProgramCacheKey = () => 'footballer-hair';
  material.userData.outlineParameters = { visible: false };
  return material;
}
