import * as THREE from 'three';

const faceCellMetres = .018;
const necklineHeight = 1.515;

// Cluster the head at broadcast distance. The lower neck and
// all skin weights at the collar stay exact. The near portrait is never modified.
export function distantFaceGeometry(source) {
  const representative = new Map(), vertices = [], remap = [];
  const points = source.attributes.position;
  for (let index = 0; index < points.count; index++) {
    const key = positionCell(points,index);
    if (!representative.has(key)) { representative.set(key,vertices.length); vertices.push(index); }
    remap.push(representative.get(key));
  }
  const result = new THREE.BufferGeometry();
  for (const [name,attribute] of Object.entries(source.attributes)) result.setAttribute(name, copyAttributes(attribute,vertices));
  const triangles = [];
  for (let index = 0; index < source.index.count; index+=3) {
    const a = remap[source.index.getX(index)], b = remap[source.index.getX(index+1)], c = remap[source.index.getX(index+2)];
    if (a!==b && b!==c && c!==a) triangles.push(a,b,c);
  }
  result.setIndex(triangles);
  return result;
}

function positionCell(points,index) {
  const height = points.getY(index);
  if (height < necklineHeight) return 'neck:'+index;
  return [points.getX(index),height,points.getZ(index)].map(value=>Math.round(value/faceCellMetres)).join(':');
}

function copyAttributes(attribute, vertices) {
  const { itemSize, array, normalized } = attribute;
  const data = new array.constructor(vertices.length * itemSize);
  for (const [index,source] of vertices.entries()) data.set(array.subarray(source*itemSize,(source+1)*itemSize),index*itemSize);
  return new THREE.BufferAttribute(data,itemSize,normalized);
}
