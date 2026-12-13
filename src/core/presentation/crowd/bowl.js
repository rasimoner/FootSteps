import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import * as T from 'three';
import { stands } from './terraces.js';

function surface(color) {
  const material = new T.MeshBasicMaterial({ color: color ?? 0xffffff, vertexColors: !color });
  material.userData.outlineParameters = { visible: false };
  return material;
}

function backing(group, stand, material) {
  const depth = stand.rows * SIM_VIEW_DATA.crowd.rowDepth, height = stand.rows * stand.rise;
  const geometry = new T.PlaneGeometry((stand.reach+depth)*2,Math.hypot(depth,height));
  const mesh = new T.Mesh(geometry,material);
  mesh.rotation.x = -Math.atan2(depth,height);
  mesh.position.set(0,SIM_VIEW_DATA.crowd.platform-.55+height/2,-depth/2);
  group.add(mesh);
}

function ribbon(model, corners, colors) {
  const base = model.points.length/3;
  for (const [i,corner] of corners.entries()) {
    model.points.push(...corner);
    model.shades.push(...new T.Color(colors[i>>1]).toArray());
  }
  model.indices.push(base,base+1,base+2,base+2,base+1,base+3);
}

function strip(model, bounds, colors) {
  const [left,right,y,z,top,back] = bounds;
  ribbon(model,[[left,y,z],[right,y,z],[left,top,back],[right,top,back]],colors);
}

function step(model, stand, row) {
  const reach = stand.reach+row*SIM_VIEW_DATA.crowd.rowDepth;
  const z = -row*SIM_VIEW_DATA.crowd.rowDepth+.41, y = SIM_VIEW_DATA.crowd.platform+row*stand.rise;
  const bottom = row ? y-stand.rise : 0;
  strip(model,[-reach,reach,bottom,z,y,z],['#141b28','#444c58']);
  strip(model,[-reach,reach,y,z,y,z-.82],['#747986','#1d222e']);
  strip(model,[-reach,reach,y-.045,z+.01,y,z+.01],['#414651','#9da1ab']);
  const interval = stand.aisle * SIM_VIEW_DATA.crowd.seatWidth;
  for (let center = 0; center < reach; center += interval) {
    const half = interval/2-.62, right = Math.min(reach,center+half);
    strip(model,[center-half,right,y+.34,z-.52,y+.45,z-.52],['#0c1420','#46505e']);
    if (center) strip(model,[-right,-center+half,y+.34,z-.52,y+.45,z-.52],['#0c1420','#46505e']);
  }
}

function rail(model, stand) {
  const edge = stand.reach, y = SIM_VIEW_DATA.crowd.platform;
  for (const height of [.12,.5,.92]) {
    strip(model,[-edge,edge,y+height,.51,y+height+.047,.51],['#222a34','#b1bdc6']);
  }
  for (let x = -edge; x < edge; x+=2.55) {
    strip(model,[x,x+.064,y,.5,y+.95,.5],['#212834','#777f8d']);
  }
}

function tiers(stand) {
  const model = { points:[], shades:[], indices:[] };
  for (let row = 0; row < stand.rows; row++) step(model, stand, row);
  rail(model,stand);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(model.points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(model.shades,3));
  geometry.setIndex(model.indices);
  return new T.Mesh(geometry,surface(null));
}

export function buildBowl(scene, name) {
  const concrete = surface('#232a36');
  return stands(name).map(stand => {
    const group = new T.Group();
    group.rotation.y = stand.yaw;
    group.translateZ(-stand.offset);
    backing(group,stand,concrete);
    group.add(tiers(stand));
    scene.add(group);
    const inward = new T.Vector3(Math.sin(stand.yaw),0,Math.cos(stand.yaw));
    return position => {
      group.visible = inward.dot(position) > -stand.offset;
      return group.visible;
    };
  });
}
