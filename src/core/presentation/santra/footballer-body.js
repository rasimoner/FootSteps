import * as T from 'three';
import RIG from './rig.json';
const geometryCache = new Map();
const { sin, cos, PI } = Math;

// Each ring is a cross section of the original Santra model in bind space.
function appendSection(mesh, part, section) {
  const [y, x, z, w, depth, shade = 1, joint = part.bone] = part.rows[section];
  const [near, far, weight] = Array.isArray(joint) ? joint : [joint, joint, 0];
  const color = new T.Color(part.color);
  for (let i = 0; i <= part.segments; i++) {
    const u = i / part.segments, angle = (2 * u - .5) * PI;
    const light = shade * (.95 + .06 * cos(2 * angle));
    const index = mesh.position.length / 3, previous = index - part.segments - 1;
    mesh.position.push(x + w * sin(angle), y, z + depth * cos(angle));
    mesh.color.push(color.r * light, color.g * light, color.b * light);
    mesh.skinIndex.push(near, far, 0, 0);
    mesh.skinWeight.push(1 - weight, weight, 0, 0);
    if (part.shirt) mesh.uv.push(u, T.MathUtils.clamp((y - .97) / .54, .04, .995));
    else mesh.uv.push(part.swatch ?? .009, .015);
    if (section && i < part.segments) mesh.indices.push(previous, previous + 1, index, index, previous + 1, index + 1);
  }
}

// Reserve a strip below the shirt UVs for the active club's clothing palette.
const swatches = {
  shorts: ['#faf7f1','#132145'], socks: ['#c51226','#132852'],
  trim: ['#94142c','#172042','#ffb319','#ffdc1a'], shirt: ['#d21126','#142448'],
};
export const kitSlots = Object.keys(swatches);
function careerPart(part) {
  const slot = kitSlots.findIndex(key => swatches[key].includes(part.color));
  return slot < 0 ? part : { ...part, color: '#ffffff', swatch: (slot + 1) / (kitSlots.length + 1) };
}

function modelGeometry(style, career) {
  const key = career ? 'career-' + style : style;
  if (geometryCache.has(key)) return geometryCache.get(key);
  const mesh = { position: [], color: [], uv: [], skinIndex: [], skinWeight: [], indices: [] };
  for (const id of RIG.styles[style]) {
    const part = career ? careerPart(RIG.parts[id]) : RIG.parts[id];
    part.rows.forEach((_, i) => appendSection(mesh, part, i));
  }
  const geo = new T.BufferGeometry();
  for (const [name, count] of Object.entries({ position: 3, color: 3, uv: 2, skinIndex: 4, skinWeight: 4 })) {
    const Attribute = name === 'skinIndex' ? T.Uint16BufferAttribute : T.Float32BufferAttribute;
    geo.setAttribute(name, new Attribute(mesh[name], count));
  }
  geo.setIndex(mesh.indices);
  geo.computeVertexNormals();
  geometryCache.set(key, geo);
  return geo;
}

export function footballerBody(style, map, career = false) {
  const material = new T.MeshPhongMaterial({ map, vertexColors: true, shininess: 16 });
  const mesh = new T.SkinnedMesh(modelGeometry(style, career), material);
  const bones = [];
  for (const [parent, x, y, z] of RIG.bones) {
    const bone = new T.Bone();
    bone.position.set(x, y, z);
    (bones[parent] ?? mesh).add(bone);
    bones.push(bone);
  }
  mesh.bind(new T.Skeleton(bones));
  mesh.frustumCulled = false;
  return mesh;
}
