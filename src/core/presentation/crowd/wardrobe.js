import { paintColors } from '../../paint-colors.generated.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import * as T from 'three';

function swatch(colors, index) {
  return colors[index % colors.length];
}

export function outfit(kit, index) {
  const { primary, secondary } = kit;
  const shirt = [primary, primary, secondary, primary, secondary, primary, primary, secondary,
    ...SIM_VIEW_DATA.crowd.jackets, primary, primary][index];
  return { shirt, trim: shirt === primary ? secondary : primary, primary, secondary,
    hair: swatch(SIM_VIEW_DATA.crowd.hair, index * 3), skin: swatch(SIM_VIEW_DATA.crowd.skin, index),
    trousers: swatch(SIM_VIEW_DATA.crowd.jackets.slice(0,4), index), variant: index };
}

function line(c, color, width) {
  return (...points) => {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i],points[i + 1]);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  };
}

function oval(c, color, bounds) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(...bounds,0,0,Math.PI * 2);
  c.fill();
}

function shade(c, color, width) {
  const light = c.createLinearGradient(-width,0,width,0);
  const tint = new T.Color(color);
  light.addColorStop(0, tint.clone().multiplyScalar(.28).getStyle());
  light.addColorStop(.4, tint.clone().multiplyScalar(1.15).getStyle());
  light.addColorStop(.78, tint.getStyle());
  light.addColorStop(1, tint.multiplyScalar(.45).getStyle());
  return light;
}

function head(c, kit) {
  const { skin, hair, variant, primary } = kit;
  const tilt = variant % 3 - 1;
  if (variant % 5 === 0) oval(c,hair,[0,-4,7,11]);
  oval(c,shade(c,skin,6),[tilt,-7,5.5,7]);
  oval(c,variant % 6 ? hair : primary,[0,-12,5.9,3.8]);
  if (variant % 6 === 0) line(c,primary,2)(-6,-10,7,-10);
  line(c,paintColors.paletteRose_13,1.2)(tilt-3,-7,tilt+3,-7);
  if (variant % 4 === 1) line(c,hair,2.3)(tilt-4,-4,tilt,-1,tilt+4,-4);
}

function torso(c, kit, seated) {
  const { shirt, trim, variant, trousers } = kit;
  const hip = seated ? 25 : 31;
  for (const side of [-1,1]) {
    const x = side * (seated ? 8 : 5);
    line(c,trousers,9)(side * 4,hip,x,hip + 6,x + side, seated ? 43 : 68);
    line(c,paintColors.paletteBlue_68,4)(x,seated ? 44 : 69,x + 3*side,seated ? 44 : 69);
  }
  line(c,shade(c,shirt,11),20)(0,10,0,hip-5);
  if (variant % 3 === 0) line(c,trim,4)(-4,3,-4,hip);
  if (variant % 4 === 1) line(c,trim,5)(-8,13,8,13);
  line(c,paintColors.paletteNeutral_0_15,2)(-8,hip-6,6,hip-4);
  line(c,trim,2)(-5,1,0,4,5,1);
  if (variant % 2 === 0) line(c,kit.primary,4)(-6,1,4,4,6,21);
}

function gestures(pose, side, variant) {
  return pose === 3 || (pose === 2 && (side > 0 || variant % 3));
}

function sleeves(c, kit, pose) {
  for (const side of [-1,1]) {
    const up = gestures(pose, side, kit.variant);
    const elbow = side * (up ? 18 : 13), reach = side * (up ? 19 : 9);
    const hand = up ? -27 : pose ? 28 : 22, bend = up ? -11 : 17;
    line(c,kit.variant > 7 ? kit.shirt : kit.skin,4.8)(elbow,bend,reach,hand);
    line(c,kit.shirt,7.4)(side*8,6,elbow,bend);
    oval(c,kit.skin,[reach,hand,2.8,3.5]);
  }
  if (pose === 3) scarf(c, kit);
}

function scarf(c, kit) {
  line(c,kit.primary,7)(-22,-26,0,-24,22,-26);
  for (const x of [-19,-12,12,19]) line(c,kit.secondary,4)(x,-28,x,-23);
  line(c,kit.secondary,2)(-20,-26,20,-26);
}

// One mipmapped sheet per fixture. Distant supporters share a draw instead of individual skeletons.
export function wardrobe(teams) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 1024;
  const c = sheet.getContext('2d');
  c.lineJoin = c.lineCap = 'round';
  for (let row = 0; row < 8; row++) {
    const pose = row % 4;
    for (let i = 0; i < 16; i++) {
      const kit = outfit(teams[row >> 2],i);
      c.save();
      c.translate(64*i+32,128*row+(pose ? 54 : 79));
      c.scale(.92 + (i % 4)*.05,1);
      torso(c,kit,!pose);
      head(c,kit);
      sleeves(c,kit,pose);
      c.restore();
    }
  }
  const map = new T.CanvasTexture(sheet);
  map.minFilter = T.LinearMipMapNearestFilter;
  return map;
}
