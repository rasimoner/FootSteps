import { paintColors } from '../../paint-colors.generated.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import * as T from 'three';
import { stands } from './terraces.js';

function surface(color) {
  const material = new T.MeshBasicMaterial({ color: color ?? paintColors.paletteNeutral_100_8, vertexColors: !color });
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
  strip(model,[-reach,reach,bottom,z,y,z],[paintColors.paletteSky_12_4,paintColors.paletteSky_31]);
  strip(model,[-reach,reach,y,z,y,z-.82],[paintColors.paletteSky_49,paintColors.paletteSky_15_3]);
  strip(model,[-reach,reach,y-.045,z+.01,y,z+.01],[paintColors.paletteSky_29_2,paintColors.paletteSky_64]);
  const interval = stand.aisle * SIM_VIEW_DATA.crowd.seatWidth;
  for (let center = 0; center < reach; center += interval) {
    const half = interval/2-.62, right = Math.min(reach,center+half);
    strip(model,[center-half,right,y+.34,z-.52,y+.45,z-.52],[paintColors.paletteSky_9_10,paintColors.paletteSky_32]);
    if (center) strip(model,[-right,-center+half,y+.34,z-.52,y+.45,z-.52],[paintColors.paletteSky_9_10,paintColors.paletteSky_32]);
  }
}

function rail(model, stand) {
  const edge = stand.reach, y = SIM_VIEW_DATA.crowd.platform;
  for (const height of [.12,.5,.92]) {
    strip(model,[-edge,edge,y+height,.51,y+height+.047,.51],[paintColors.paletteSky_17_2,paintColors.paletteSky_74]);
  }
  for (let x = -edge; x < edge; x+=2.55) {
    strip(model,[x,x+.064,y,.5,y+.95,.5],[paintColors.paletteSky_17_3,paintColors.paletteSky_51]);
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

export function buildBowl(scene, name, layer) {
  const concrete = surface(paintColors.paletteSky_17_4);
  return stands(name).map(stand => {
    const group = new T.Group();
    group.rotation.y = stand.yaw;
    group.translateZ(-stand.offset);
    backing(group,stand,concrete);
    group.add(tiers(stand));
    for (const part of group.children) part.layers.set(layer);
    scene.add(group);
    const inward = new T.Vector3(Math.sin(stand.yaw),0,Math.cos(stand.yaw));
    return position => {
      group.visible = inward.dot(position) > -stand.offset;
      return group.visible;
    };
  });
}
