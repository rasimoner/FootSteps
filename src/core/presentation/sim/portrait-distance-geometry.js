import * as THREE from 'three';

const faceCellMetres = .018;
const necklineHeight = 1.515;

// Reduce broadcast geometry by contracting actual edges, never by welding
// unrelated surfaces that happen to share a spatial cell (eyelids, lips, ears).
export function distantFaceGeometry(source) {
  const mesh = contractionMesh(source);
  for (const [from, to] of mesh.edges) contractEdge(mesh, from, to);
  return compactGeometry(source, mesh);
}

function contractionMesh(source) {
  const points = source.attributes.position;
  const cells = Array.from({ length: points.count }, (_, index) => positionCell(points, index));
  const triangles = [], incident = cells.map(() => new Set()), edges = new Map();
  for (let index = 0; index < source.index.count; index += 3) {
    const face = [0, 1, 2].map(offset => source.index.getX(index + offset));
    triangles.push(face);
    for (const vertex of face) incident[vertex].add(face);
    for (let edge = 0; edge < 3; edge++) {
      const a = face[edge], b = face[(edge + 1) % 3];
      if (cells[a] === cells[b]) edges.set(edgeKey(a, b), [Math.max(a, b), Math.min(a, b)]);
    }
  }
  return { points, triangles, incident, edges: [...edges.values()].sort((a, b) => edgeLength(points, a) - edgeLength(points, b)), parent: cells.map((_, index) => index) };
}

function edgeKey(a, b) { return `${Math.min(a,b)}:${Math.max(a,b)}`; }
function edgeLength(points, [a,b]) {
  return (points.getX(a)-points.getX(b)) ** 2 + (points.getY(a)-points.getY(b)) ** 2 + (points.getZ(a)-points.getZ(b)) ** 2;
}

function root(parent, vertex) {
  while (parent[vertex] !== vertex) vertex = parent[vertex];
  return vertex;
}

function neighbors(faces, vertex) {
  return new Set([...faces].flat().filter(other => other !== vertex));
}

// The link condition leaves a closed, consistently wound two-manifold.
function validLink(mesh, from, to) {
  const shared = [...mesh.incident[from]].filter(face => face.includes(to));
  if (shared.length !== 2) return false;
  const target = neighbors(mesh.incident[to], to);
  const common = [...neighbors(mesh.incident[from], from)].filter(other => target.has(other));
  return common.length === 2 && shared.every(face => common.includes(face.find(vertex => vertex !== from && vertex !== to)));
}

function faceNormal(points, face) {
  const [a,b,c] = face.map(vertex => new THREE.Vector3().fromBufferAttribute(points, vertex));
  return b.sub(a).cross(c.sub(a));
}

function preservesWinding(mesh, from, to) {
  return [...mesh.incident[from]].every(face => face.includes(to) ||
    faceNormal(mesh.points, face).dot(faceNormal(mesh.points, face.map(vertex => vertex === from ? to : vertex))) > 0);
}

function contractEdge(mesh, source, target) {
  const from = root(mesh.parent, source), to = root(mesh.parent, target);
  if (from === to || !validLink(mesh, from, to) || !preservesWinding(mesh, from, to)) return;
  for (const face of mesh.incident[from]) {
    for (const vertex of face) mesh.incident[vertex].delete(face);
    if (face.includes(to)) { face.length = 0; continue; }
    face[face.indexOf(from)] = to;
    for (const vertex of face) mesh.incident[vertex].add(face);
  }
  mesh.parent[from] = to;
}

function compactGeometry(source, mesh) {
  const vertices = [], remap = new Map(), triangles = [];
  for (const face of mesh.triangles) for (const vertex of face) {
    if (!remap.has(vertex)) { remap.set(vertex, vertices.length); vertices.push(vertex); }
    triangles.push(remap.get(vertex));
  }
  const result = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) result.setAttribute(name, copyAttributes(attribute, vertices));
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
