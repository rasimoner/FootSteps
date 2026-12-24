import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import * as T from 'three';
import { buildBowl } from './bowl.js';
import { terraceLayout } from './terraces.js';
import { outfit, wardrobe } from './wardrobe.js';
import { choreography } from './choreography.js';
import { articulated, supporter } from './supporter.js';

function pennant() {
  const cloth = new T.PlaneGeometry(1.14, .33, 6, 3).translate(.57,.835,0);
  const { position,uv } = cloth.attributes;
  const vertices = [...position.array,-.018,.33,0,.018,.33,0,-.018,1,0,.018,1,0];
  const start = position.count;
  cloth.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  cloth.setAttribute('uv',new T.Float32BufferAttribute([...uv.array,0,-1,0,-1,0,-1,0,-1],2));
  cloth.setIndex([...cloth.index.array,start,start+1,start+2,start+2,start+1,start+3]);
  return cloth;
}

function figure() {
  const geometry = new T.BufferGeometry(), body = supporter();
  geometry.setAttribute('position',new T.Float32BufferAttribute(body.position,3));
  geometry.setAttribute('cut',new T.Float32BufferAttribute(body.cut,3));
  geometry.setIndex(body.index);
  return geometry;
}

function attribute(geometry, name, values) {
  geometry.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),name === 'identity' ? 4 : 3));
}

function dress(geometry, seats, outfits) {
  const clothes = seats.map(seat => outfits[+seat.away][Math.floor(seat.seed*16)]);
  for (const key of ['shirt','hair','skin','trousers']) {
    attribute(geometry,key,clothes.flatMap(item => new T.Color(item[key]).toArray()));
  }
}

// A single indexed strip batch avoids thousands of tiny instance dispatches on mobile drivers.
function pack(source) {
  const target = new T.BufferGeometry(), size = source.attributes.position.count;
  const count = source.instanceCount, index = source.index.array;
  const indices = new Uint16Array(count * index.length);
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < index.length; j++) indices[i*index.length+j] = i*size+index[j];
  }
  target.setIndex(new T.BufferAttribute(indices,1));
  for (const [key, attribute] of Object.entries(source.attributes)) {
    const { itemSize, array, isInstancedBufferAttribute } = attribute;
    const data = new Float32Array(size * itemSize * count);
    for (let i = 0; i < count; i++) {
      const slice = isInstancedBufferAttribute ? array.subarray(i*itemSize,(i+1)*itemSize) : array;
      for (let offset = 0; offset < size*itemSize; offset += slice.length) data.set(slice,i*size*itemSize+offset);
    }
    target.setAttribute(key,new T.BufferAttribute(data,itemSize));
  }
  return target;
}

// The fixed floodlight pools and upper-tier falloff need no per-frame trigonometry.
function illumination(seat, yaw) {
  const pool = .79 + .18*Math.cos(seat.x*.21+seat.z*.36)+.07*Math.sin(seat.y*.46);
  const shade = pool*(.68+.45*seat.seed)*(1-.42*T.MathUtils.smoothstep(seat.y,2,21));
  return [Math.sin(yaw),Math.cos(yaw),Math.sqrt(.88*shade+.008)];
}

function batch(block, shape, material) {
  const { seats,yaw } = block, geometry = new T.InstancedBufferGeometry();
  geometry.index = shape.index;
  Object.assign(geometry.attributes,shape.attributes);
  delete geometry.attributes.normal;
  attribute(geometry,'anchor',seats.flatMap(s => [s.x,s.y,s.z]));
  attribute(geometry,'identity',seats.flatMap(s => [s.seed,s.style,+s.away,yaw]));
  if (shape.attributes.position.count === 4) attribute(geometry,'lighting',seats.flatMap(seat => illumination(seat,yaw)));
  geometry.instanceCount = seats.length;
  const mesh = new T.Mesh(shape.attributes.cut ? geometry : pack(geometry),material);
  mesh.frustumCulled = false;
  return mesh;
}

function section(block, shapes, materials) {
  const bounds = new T.Box3();
  for (const seat of block.seats) bounds.expandByPoint(seat);
  const far = batch(block,shapes.far,materials.crowdMat);
  const poles = block.seats.filter(s => s.flag);
  const flags = poles.length ? batch({ ...block, seats:poles },shapes.flag,materials.flagMat) : null;
  const near = block.front ? batch(block,shapes.near,materials.near) : null;
  if (near) dress(near.geometry,block.seats,shapes.outfits);
  bounds.max.y += 3.4;
  bounds.expandByVector(new T.Vector3(1.65,.12,1.65));
  return { far, near, flags, bounds, side:block.side };
}

// The blurred picture behind close shots (a render target) needs no modelled supporters.
function visibility(scene, sections, sides) {
  const frustum = new T.Frustum(), matrix = new T.Matrix4();
  const before = scene.onBeforeRender;
  const facing = [];
  scene.onBeforeRender = function(...args) {
    before.apply(this,args);
    const camera = args[2], detailReach = args[3] ? 0 : SIM_VIEW_DATA.crowd.nearDistance;
    for (const [index,side] of sides.entries()) facing[index] = side(camera.position);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const { bounds,near,far,flags,side } of sections) {
      const visible = facing[side] && frustum.intersectsBox(bounds);
      if (flags) flags.visible = visible;
      if (near) near.visible = visible && bounds.distanceToPoint(camera.position) < detailReach;
      far.visible = visible && !near?.visible;
    }
  };
}

function configure(uniforms, teams) {
  const pattern = { v:0,h:1,d:2 };
  uniforms.wardrobe.value?.dispose();
  uniforms.wardrobe.value = wardrobe(teams);
  uniforms.primary.value = teams.map(team => new T.Color(team.primary));
  uniforms.secondary.value = teams.map(team => new T.Color(team.secondary));
  uniforms.patterns.value.fromArray(teams.map(team => pattern[team.pattern] ?? 0));
}

// layer: where a camera finds the stands and their crowd, for views that draw them on their own.
export function createTerraces(scene, name, layer = 0) {
  const sides = buildBowl(scene,name,layer);
  const materials = choreography(articulated), sections = [], meshes = [];
  visibility(scene,sections,sides);
  const far = new T.PlaneGeometry(1.28,2.56).translate(0,1.22,0);
  function buildCrowd(...colors) {
    const [primary,secondary,visitor,alternate,homePattern,awayPattern] = colors;
    const teams = [{primary,secondary,pattern:homePattern},{primary:visitor,secondary:alternate,pattern:awayPattern}];
    for (const mesh of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    sections.length = meshes.length = 0;
    configure(materials.uniforms,teams);
    const outfits = teams.map(team => Array.from({length:16},(_,i) => outfit(team,i)));
    const shapes = { far, near:figure(), flag:pennant(), outfits };
    for (const block of terraceLayout(name)) {
      const group = section(block,shapes,materials);
      sections.push(group);
      meshes.push(...[group.far,group.near,group.flags].filter(Boolean));
    }
    for (const mesh of meshes) mesh.layers.set(layer);
    scene.add(...meshes);
    return meshes.slice();
  }
  return { crowdMat:materials.crowdMat, flagMat:materials.flagMat, buildCrowd };
}
