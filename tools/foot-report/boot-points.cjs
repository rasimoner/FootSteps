const fs = require('node:fs');
const path = require('node:path');

const BOOT_PARTS = [4, 5]; // upper and sole with its studs (footballer/body-model.js)
const TILTS = [0, 0.25, 0.7, 1.3], DIRECTIONS = 16;

/* How high the lowest point of a drawn boot is off the grass. Of the whole boot only the vertices are asked that are
   the lowest one in some position of the foot: a match has a quarter of a million boots to measure. */
async function readBootPoints({ SRC, locate, THREE }) {
  const { decodeBody, bodySkeleton } = await import(path.join(SRC, locate('body-model.js')));
  const body = decodeBody(JSON.parse(fs.readFileSync(path.join(SRC, locate('footballer-body.json')), 'utf8'))), { attributes } = body.near;
  const points = { Left: outermost(attributes, 'Left'), Right: outermost(attributes, 'Right') }, skeletons = new WeakMap();
  return (actor, side) => {
    if (!skeletons.has(actor)) skeletons.set(actor, bodySkeleton(body, actor.bones));
    return Math.min(...points[side].map(vertex => heightOf({ THREE, attributes, skeleton: skeletons.get(actor) }, vertex)));
  };
}

function outermost({ position, part }, side) {
  const vertices = Array.from({ length: position.count }, (_, vertex) => vertex)
    .filter(vertex => BOOT_PARTS.includes(part.getX(vertex)) && (position.getX(vertex) > 0 ? 'Left' : 'Right') === side);
  const farthest = ([x, y, z]) => vertices.reduce((best, vertex) => {
    const reach = x * position.getX(vertex) + y * position.getY(vertex) + z * position.getZ(vertex);
    return reach > best.reach ? { vertex, reach } : best;
  }, { reach: -Infinity }).vertex;
  return [...new Set(downwards().map(farthest))];
}

function downwards() {
  return TILTS.flatMap(tilt => Array.from({ length: DIRECTIONS }, (_, index) => {
    const angle = index * 2 * Math.PI / DIRECTIONS;
    return [Math.sin(tilt) * Math.cos(angle), -Math.cos(tilt), Math.sin(tilt) * Math.sin(angle)];
  }));
}

function heightOf({ THREE, attributes: { position, skinIndex, skinWeight }, skeleton }, vertex) {
  const moved = new THREE.Matrix4(), point = new THREE.Vector3();
  return [0, 1, 2, 3].reduce((height, part) => {
    const weight = skinWeight.getComponent(vertex, part), bone = skinIndex.getComponent(vertex, part);
    if (!weight) return height;
    moved.multiplyMatrices(skeleton.bones[bone].matrixWorld, skeleton.boneInverses[bone]);
    return height + weight * point.fromBufferAttribute(position, vertex).applyMatrix4(moved).y;
  }, 0);
}

module.exports = { readBootPoints };
