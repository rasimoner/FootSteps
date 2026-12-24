// The form of a head: one plain head, moved by the shape targets of its owner's look, with the hull of his hair and
// beard over the skin. Works in vertices; head-model.js spreads them over the mesh.
import { scaled, unpack } from './body-model.js';

const FINE = 32767, COARSE = 127, BYTE = 255;
const HAIRLINE = { lowest: -.25, range: 1.5 };

const smooth = (low, high, value) => {
  const share = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return share * share * (3 - 2 * share);
};

// a target names the vertices it moves; one that moves them all leaves the names out and is finer
function decodeTarget({ at, by, reach, eyes }) {
  return at ? { at: unpack(at, Uint16Array), by: scaled(unpack(by, Int8Array), reach / COARSE), eyes }
    : { at: null, by: scaled(unpack(by, Int16Array), reach / FINE), eyes };
}

const decodeAll = (items, decode) => Object.fromEntries(Object.entries(items).map(([name, item]) => [name, decode(item)]));
const decodeVolume = ({ volume }) => volume && scaled(unpack(volume.by, Uint8Array), volume.reach / BYTE);

export function decodeShapes(asset, wedges) {
  const { origin, unit, skin } = asset;
  const corners = unpack(asset.near, Uint16Array).map(wedge => wedges[wedge]);
  return { skin,
    plain: scaled(unpack(asset.positions, Int16Array), unit).map((value, index) => value + origin[index % 3]),
    corners: corners.filter((_vertex, corner) => [0, 1, 2].every(side => corners[corner - corner % 3 + side] < skin)),
    fix: scaled(unpack(asset.normalFix, Int8Array), 1 / COARSE), still: scaled(unpack(asset.stillNormals, Int8Array), 1 / COARSE),
    hold: scaled(unpack(asset.hold, Uint8Array), 1 / BYTE),
    recede: scaled(unpack(asset.recede, Uint8Array), HAIRLINE.range / BYTE).map(value => value + HAIRLINE.lowest),
    targets: decodeAll(asset.targets, decodeTarget), hair: decodeAll(asset.hair, decodeVolume), beards: decodeAll(asset.beards, decodeVolume) };
}

const either = (value, above, below) => [value > 0 ? above : below, Math.abs(value)];

function weightsOf(look, targets) {
  const sliders = Object.keys(targets).filter(name => name.endsWith('+')).map(name => name.slice(0, -1));
  return Object.fromEntries([['african', look.african], ['asian', look.asian], ['aged', look.folds], ['crooked', look.crooked],
    [look.form, look.formStrength], either(look.heaviness, 'heavy', 'lean'), either(look.muscle, 'muscular', 'slight'),
    ...sliders.map(name => either(look[name], `${name}+`, `${name}-`))]);
}

function move(points, { at, by }, weight) {
  if (!at) for (let index = 0; index < points.length; index++) points[index] += by[index] * weight;
  else for (let entry = 0; entry < at.length; entry++) {
    const from = entry * 3, to = at[entry] * 3;
    points[to] += by[from] * weight;
    points[to + 1] += by[from + 1] * weight;
    points[to + 2] += by[from + 2] * weight;
  }
}

// the head hangs on its eyes: wherever the targets take them, it is moved back so that they stay in place
function shapedPoints(shapes, look) {
  const points = shapes.plain.slice(), shift = [0, 0];
  for (const [name, weight] of Object.entries(weightsOf(look, shapes.targets))) {
    const target = shapes.targets[name];
    if (!weight) continue;
    move(points, target, weight);
    shift[0] += target.eyes[0] * weight;
    shift[1] += target.eyes[1] * weight;
  }
  shapes.hold.forEach((hold, vertex) => {
    points[vertex * 3 + 1] -= shift[0] * hold;
    points[vertex * 3 + 2] -= shift[1] * hold;
  });
  return points;
}

// every triangle weighs by its area; `fix` holds what the finer original mesh knows better
function normalsOf(points, { corners, fix, still, skin }) {
  const normals = new Float32Array(points.length);
  for (let corner = 0; corner < corners.length; corner += 3) addTriangle(points, normals, corners.subarray(corner, corner + 3));
  for (let vertex = 0; vertex < skin * 3; vertex += 3) {
    const size = Math.hypot(normals[vertex], normals[vertex + 1], normals[vertex + 2]) || 1;
    for (let axis = 0; axis < 3; axis++) normals[vertex + axis] = normals[vertex + axis] / size + fix[vertex + axis];
    const length = Math.hypot(normals[vertex], normals[vertex + 1], normals[vertex + 2]) || 1;
    for (let axis = 0; axis < 3; axis++) normals[vertex + axis] /= length;
  }
  normals.set(still, skin * 3);
  return normals;
}

function addTriangle(points, normals, [first, second, third]) {
  const a = first * 3, b = second * 3, c = third * 3;
  const ux = points[b] - points[a], uy = points[b + 1] - points[a + 1], uz = points[b + 2] - points[a + 2];
  const vx = points[c] - points[a], vy = points[c + 1] - points[a + 1], vz = points[c + 2] - points[a + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  for (const vertex of [a, b, c]) {
    normals[vertex] += nx;
    normals[vertex + 1] += ny;
    normals[vertex + 2] += nz;
  }
}

// How much of the hull is left at a height above a boy's hairline. `bare` says how far that line has gone back; the hull
// begins softly behind it.
const hullLeft = (height, bare) => 1 - Math.min(1, bare * 10) * (1 - smooth(bare - .1, bare + .35, height));

// loose strands need the whole hull under them: over its soft beginning they would hang in front of the forehead
export const carriesLooseHair = (height, bare) => hullLeft(height, bare) > .98;

function coverWith(points, normals, { hair, beard, recede, bare }) {
  recede.forEach((height, vertex) => {
    const thick = Math.max(hair ? hair[vertex] * hullLeft(height, bare) : 0, beard ? beard[vertex] : 0);
    if (thick) for (let axis = 0; axis < 3; axis++) points[vertex * 3 + axis] += normals[vertex * 3 + axis] * thick;
  });
}

export function shapeHead(shapes, look) {
  const points = shapedPoints(shapes, look), hair = shapes.hair[look.hair], beard = shapes.beards[look.beard];
  let normals = normalsOf(points, shapes);
  if (hair || beard) {
    coverWith(points, normals, { hair, beard, recede: shapes.recede, bare: look.bare });
    normals = normalsOf(points, shapes);
  }
  return { points, normals };
}
