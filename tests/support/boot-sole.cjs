const fs = require('node:fs');
const path = require('node:path');
const { SRC, locate } = require('./game.cjs');

const BOOT_PARTS = [4, 5]; // upper and sole with its studs (footballer/body-model.js)
let pending;

/* How high a drawn boot is off the grass: the lowest point of the real boot, studs and all, moved with the bones of
   the posed skeleton as the graphics card moves it. Below zero it stands in the grass. */
function loadBootSoles() { return pending ??= readBootSoles(); }

async function readBootSoles() {
  const { decodeBody, bodySkeleton } = await import(path.join(SRC, locate('body-model.js'))), THREE = await import('three');
  const body = decodeBody(JSON.parse(fs.readFileSync(path.join(SRC, locate('footballer-body.json')), 'utf8'))), { near } = body;
  const { position, part } = near.attributes, points = { Left: [], Right: [] };
  for (let vertex = 0; vertex < position.count; vertex++)
    if (BOOT_PARTS.includes(part.getX(vertex))) points[position.getX(vertex) > 0 ? 'Left' : 'Right'].push(vertex);
  const skeletons = new WeakMap(), skeletonOf = actor => {
    if (!skeletons.has(actor)) skeletons.set(actor, bodySkeleton(body, actor.bones));
    return skeletons.get(actor);
  };
  return { height: (actor, side) => lowestPoint({ THREE, near, skeleton: skeletonOf(actor) }, points[side]) };
}

function lowestPoint({ THREE, near: { attributes: { position, skinIndex, skinWeight } }, skeleton }, vertices) {
  const moved = skeleton.bones.map((bone, index) => bone && new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, skeleton.boneInverses[index]));
  const heightOf = vertex => {
    const point = new THREE.Vector3().fromBufferAttribute(position, vertex);
    return [0, 1, 2, 3].reduce((sum, part) => {
      const weight = skinWeight.getComponent(vertex, part);
      return weight ? sum + weight * point.clone().applyMatrix4(moved[skinIndex.getComponent(vertex, part)]).y : sum;
    }, 0);
  };
  return Math.min(...vertices.map(heightOf));
}

module.exports = { loadBootSoles };
