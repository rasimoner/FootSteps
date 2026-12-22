import * as THREE from 'three';
import { previousNeckProfile } from './neck-profile-pilot.js';

// The baked face has one open lower boundary. Reuse its actual vertex indices so normals
// and skinning remain continuous from skull to collar (no overlapping neck cylinder).
export function faceBoundary(indices) {
  const edges = new Map();
  for (let i = 0; i < indices.length; i += 3) for (let j = 0; j < 3; j++) {
    const from = indices[i + j], to = indices[i + (j + 1) % 3];
    const key = from < to ? from + ':' + to : to + ':' + from;
    if (edges.has(key)) edges.delete(key);
    else edges.set(key, [from, to]);
  }
  const forward = new Map(edges.values()), first = forward.keys().next().value, boundary = [];
  let index = first;
  do {
    if (index == null || boundary.length >= forward.size) throw new Error('The head has an invalid open boundary.');
    boundary.push(index); index = forward.get(index);
  } while (index !== first);
  if (boundary.length !== forward.size) throw new Error('A single neck opening is required.');
  return boundary;
}

function neckRingPoint(point, angle, ring) {
  const regular = new THREE.Vector3(Math.cos(angle) * ring.width, ring.y, Math.sin(angle) * ring.depth + ring.center);
  return point.clone().lerp(regular, ring.mix);
}

export function stitchAnatomicalNeck(geometry, tone, profile = previousNeckProfile) {
  const points = Array.from(geometry.attributes.position.array), colors = Array.from(geometry.attributes.color.array);
  const indices = Array.from(geometry.index.array), boundary = faceBoundary(indices);
  const weights = Array(geometry.attributes.position.count).fill(1), rings = [];
  const baseColor = new THREE.Color(tone).multiplyScalar(.83);
  const first = new THREE.Vector3().fromArray(points, boundary[0] * 3);
  const start = Math.atan2(first.z + .009, first.x);
  regularizeOpening({ points, colors, indices }, { boundary, start, baseColor, opening: profile.opening });
  fitNapeProfile(points, profile);
  if (profile.upperNapeRelief) relieveUpperNape(points, profile.upperNapeRelief);
  let prior = boundary;
  for (const ring of profile.rings) {
    const next = appendNeckRing({ points, colors, weights }, { boundary, start, ring, baseColor });
    connectRings(indices, prior, next);
    rings.push(next);
    prior = next;
  }
  if (profile.sealCollar) sealCollar({ points, colors, indices, weights }, prior, baseColor);
  installNeckSurface(geometry, { points, colors, indices });
  smoothCollarNormals(geometry, { boundary, rings, profile });
  return weights;
}

function installNeckSurface(geometry, { points, colors, indices }) {
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  // The face already has normals. Reallocate them after adding neck vertices; otherwise
  // the shorter buffer silently drops collar normals and misaligns subsequent eye normals.
  geometry.deleteAttribute('normal');
  geometry.computeVertexNormals();
}

function sealCollar({ points, colors, indices, weights }, ring, baseColor) {
  const center = points.length / 3;
  const middle = new THREE.Vector3();
  for (const index of ring) middle.add(new THREE.Vector3().fromArray(points, index * 3));
  middle.multiplyScalar(1 / ring.length);
  points.push(...middle.toArray()); colors.push(...baseColor.toArray()); weights.push(0);
  for (let i = 0; i < ring.length; i++) indices.push(ring[(i+1)%ring.length], ring[i], center);
}

function smoothCollarNormals(geometry, { boundary, rings, profile }) {
  const normals = geometry.attributes.normal, points = geometry.attributes.position;
  [boundary, ...rings].forEach((row, rowIndex) => {
    const crossSection = rowIndex === 0 ? profile.opening : profile.rings[rowIndex - 1];
    for (const index of row) {
      const radial = new THREE.Vector3(points.getX(index) / crossSection.width, .12,
        (points.getZ(index) - crossSection.center) / crossSection.depth).normalize();
      const normal = new THREE.Vector3().fromBufferAttribute(normals, index);
      normal.lerp(radial, rowIndex === 0 ? .38 : .72).normalize();
      normals.setXYZ(index, ...normal.toArray());
    }
  });
}

function regularizeOpening({ points, colors, indices }, { boundary, start, baseColor, opening }) {
  const neighbors = vertexNeighbors(points.length / 3, indices);
  const fixed = new Set(boundary), offsets = Array.from({length: points.length / 3}, () => new THREE.Vector3());
  boundary.forEach((vertex, step) => {
    const angle = start - step / boundary.length * Math.PI * 2;
    const original = new THREE.Vector3().fromArray(points, vertex * 3);
    const target = new THREE.Vector3(Math.cos(angle) * opening.width, opening.y + opening.rearLift * Math.max(0,-Math.sin(angle)), opening.center + Math.sin(angle) * opening.depth);
    offsets[vertex].copy(target).sub(original).multiplyScalar(.94);
    const pigment = new THREE.Color().fromArray(colors, vertex * 3).lerp(baseColor, .7);
    colors.splice(vertex * 3, 3, ...pigment.toArray());
  });
  // Relax the neighboring jaw/nape vertices, leaving the face and skull above the join untouched.
  let previous = offsets;
  for (let iteration = 0; iteration < 12; iteration++) {
    previous = previous.map((offset, vertex) => {
      if (fixed.has(vertex) || points[vertex * 3 + 1] > 1.64 || !neighbors[vertex].size) return offset;
      const average = new THREE.Vector3();
      for (const other of neighbors[vertex]) average.add(previous[other]);
      return average.multiplyScalar(.92 / neighbors[vertex].size);
    });
  }
  previous.forEach((offset, vertex) => {
    points[vertex * 3] += offset.x; points[vertex * 3 + 1] += offset.y; points[vertex * 3 + 2] += offset.z;
  });
}

// Fit the posterior neck to a continuous anatomical curve from the collar to the occiput.
// The face, ear and crown remain fixed. A smooth envelope replaces the abrupt back-facing lump.
export function posteriorNeckDepth(height, profile = previousNeckProfile) {
  return THREE.MathUtils.lerp(profile.rearStart, profile.rearEnd, THREE.MathUtils.smoothstep(height, 1.565, 1.675));
}

function fitNapeProfile(points, profile) {
  for (let index = 0; index < points.length; index += 3) {
    const x = points[index], y = points[index + 1], z = points[index + 2];
    if (y > 1.685 || z > -.025) continue;
    const growth = THREE.MathUtils.smoothstep(y, 1.565, 1.675);
    const width = THREE.MathUtils.lerp(profile.widthStart, profile.widthEnd, growth);
    const ellipse = Math.sqrt(Math.max(0, 1 - (x / width) ** 2));
    const center = -.007;
    const target = center + (posteriorNeckDepth(y, profile) - center) * ellipse;
    const influence = THREE.MathUtils.smoothstep(-z, .025, .050)
      * (1 - THREE.MathUtils.smoothstep(Math.abs(x), .037, .071))
      * (1 - THREE.MathUtils.smoothstep(y, 1.655, 1.685));
    points[index + 2] = THREE.MathUtils.lerp(z, target, influence);
  }
}

// The lower occipital surface can project behind the hairline during the running
// pose. Recess that posterior patch only, with a smooth zero-slope border.
export function relieveUpperNape(points, amount) {
  for (let index = 0; index < points.length; index += 3) {
    const [x, y, z] = points.slice(index, index + 3);
    const height = THREE.MathUtils.smoothstep(y, 1.580, 1.625)
      * (1 - THREE.MathUtils.smoothstep(y, 1.651, 1.695));
    const lateral = 1 - THREE.MathUtils.smoothstep(Math.abs(x), .044, .084);
    const posterior = THREE.MathUtils.smoothstep(-z, .030, .060);
    points[index + 2] += amount * height * lateral * posterior;
  }
}

function vertexNeighbors(count, indices) {
  const neighbors = Array.from({length: count}, () => new Set());
  for (let i = 0; i < indices.length; i += 3) for (let j = 0; j < 3; j++) {
    const left = indices[i + j], right = indices[i + (j + 1) % 3];
    neighbors[left].add(right); neighbors[right].add(left);
  }
  return neighbors;
}

function appendNeckRing({ points, colors, weights }, { boundary, start, ring, baseColor }) {
  return boundary.map((index, step) => {
    const original = new THREE.Vector3().fromArray(points, index * 3);
    const angle = start - step / boundary.length * Math.PI * 2;
    const point = neckRingPoint(original, angle, ring);
    const color = new THREE.Color().fromArray(colors, index * 3).lerp(baseColor, ring.mix);
    const next = points.length / 3;
    points.push(...point.toArray()); colors.push(...color.toArray()); weights.push(ring.head);
    return next;
  });
}

function connectRings(indices, upper, lower) {
  for (let i = 0; i < upper.length; i++) {
    const next = (i + 1) % upper.length;
    // Reverse the existing boundary edge, sharing the exact skull vertices.
    indices.push(upper[next], upper[i], lower[i], upper[next], lower[i], lower[next]);
  }
}
