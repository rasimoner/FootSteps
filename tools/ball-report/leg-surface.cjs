const fs = require('node:fs');
const path = require('node:path');

const LEG_PARTS = [2, 3, 4, 5, 6], SHIN_TOP = 0.5, WEIGHTS = 4; // shorts, sock, upper, sole, skin (footballer/body-model.js); up to the knee

/* How far the surface of a drawn leg, from the knee (or as high up as is asked for) down with its boot, is from a point: asked
   of every vertex of the mesh the phone shows. */
async function readLegSurface({ SRC, locate, highest = SHIN_TOP }) {
  const { decodeBody, bodySkeleton } = await import(path.join(SRC, locate('body-model.js')));
  const body = decodeBody(JSON.parse(fs.readFileSync(path.join(SRC, locate('footballer-body.json')), 'utf8'))), { attributes } = body.near;
  const legs = { Left: legVertices(attributes, { side: 'Left', highest }), Right: legVertices(attributes, { side: 'Right', highest }) }, skeletons = new WeakMap();
  return (actor, side, point) => {
    if (!skeletons.has(actor)) skeletons.set(actor, bodySkeleton(body, actor.bones));
    return nearestVertex(legs[side], skinMatrices(skeletons.get(actor), legs[side].bones), point);
  };
}

function legVertices({ position, part, skinIndex, skinWeight }, { side, highest }) {
  const vertices = Array.from({ length: position.count }, (_, vertex) => vertex)
    .filter(vertex => LEG_PARTS.includes(part.getX(vertex)) && position.getY(vertex) < highest && (position.getX(vertex) > 0 ? 'Left' : 'Right') === side);
  const used = vertices.flatMap(vertex => Array.from({ length: WEIGHTS }, (_, index) => skinIndex.getComponent(vertex, index)));
  return { vertices, bones: [...new Set(used)], position: position.array, skinIndex: skinIndex.array, weights: Float32Array.from({ length: skinWeight.count * WEIGHTS }, (_, index) => skinWeight.getComponent(Math.floor(index / WEIGHTS), index % WEIGHTS)) };
}

const skinMatrices = ({ bones, boneInverses }, used) => Object.fromEntries(used.map(bone => [bone, bones[bone].matrixWorld.clone().multiply(boneInverses[bone]).elements]));

function nearestVertex({ vertices, position, skinIndex, weights }, matrices, { x, y, z }) {
  let nearest = Infinity;
  for (const vertex of vertices) {
    const px = position[vertex * 3], py = position[vertex * 3 + 1], pz = position[vertex * 3 + 2];
    let dx = -x, dy = -y, dz = -z;
    for (let index = vertex * WEIGHTS; index < (vertex + 1) * WEIGHTS; index++) {
      const weight = weights[index];
      if (!weight) continue;
      const m = matrices[skinIndex[index]];
      dx += weight * (m[0] * px + m[4] * py + m[8] * pz + m[12]);
      dy += weight * (m[1] * px + m[5] * py + m[9] * pz + m[13]);
      dz += weight * (m[2] * px + m[6] * py + m[10] * pz + m[14]);
    }
    nearest = Math.min(nearest, dx * dx + dy * dy + dz * dz);
  }
  return Math.sqrt(nearest);
}

module.exports = { readLegSurface };
