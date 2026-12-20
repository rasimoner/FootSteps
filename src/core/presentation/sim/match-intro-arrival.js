import { paintColors } from '../../paint-colors.generated.js';
import { BoxGeometry, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Scene, SRGBColorSpace } from 'three';
import { addArrivalSupporter, applyArrivalWardrobe, walkArrivalSupporter } from './match-intro-supporter.js';
import { arrivalBanner, gateGlass, plazaPavers, waveArrivalBanner } from './match-intro-arrival-materials.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { arrival } = SIM_VIEW_DATA.matchIntro;
const structure = { concrete: paintColors.paletteSky_29_3, metal: paintColors.paletteSky_53, warm: paintColors.paletteCoral_75_3, dark: paintColors.paletteSky_12_6 };
export function createMatchArrival(rig) {
  const scene = new Scene(), group = new Group();
  scene.background = new Color(paintColors.paletteSky_49_2);
  const light = arrivalSun();
  scene.add(group, light, light.target, new HemisphereLight(paintColors.paletteSky_88_5, paintColors.paletteCoral_33, 1.65));
  buildPlaza(group);
  buildGates(group);
  const flags = [-1, 1].map(side => makeFlag(group, side));
  const visitors = arrival.visitors.map((_, index) => addArrivalSupporter(group, rig, index));
  const sign = buildSign(group);
  return { scene, setClub: club => dressArrival(club, { flags, visitors, sign }),
    move(progress) {
      visitors.forEach(visitor => walkArrivalSupporter(visitor, progress));
      flags.forEach(flag => waveArrivalBanner(flag, progress * SIM_VIEW_DATA.matchIntro.seconds.exterior));
    } };
}

function arrivalSun() {
  const light = new DirectionalLight(paintColors.paletteCoral_89_3, 2.05);
  light.position.set(-8, 12, 64); light.target.position.set(0, 0, 56);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, near: .5, far: 35 });
  light.shadow.bias = -.0005;
  light.shadow.normalBias = .025;
  return light;
}

function makeBlock(parent, dimensions, { at, color, map, lit = false }) {
  const mesh = new Mesh(new BoxGeometry(...dimensions), new MeshStandardMaterial({ color, map: map ?? null,
    emissive: lit ? color : paintColors.paletteNeutral_0_3, emissiveIntensity: .58 }));
  mesh.position.set(...at);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildPlaza(group) {
  makeBlock(group, [105, .2, 95], { at: [0, -.12, 60], color: paintColors.paletteSky_38_2 });
  makeBlock(group, [13, .02, 32], { at: [0, 0, 65], color: paintColors.paletteNeutral_78, map: plazaPavers() });
  for (const side of [-1, 1]) {
    makeBlock(group, [1.7, .32, 16], { at: [side * 9.4, .14, 61], color: paintColors.paletteMint_25_3 });
    makeBlock(group, [.055, .015, 20], { at: [side * 5.2, .018, 64], color: paintColors.paletteCoral_61 });
  }
}

function buildGates(group) {
  makeBlock(group, [70, 11, 2.3], { at: [0, 5.5, 49.5], color: structure.concrete });
  makeBlock(group, [70, .18, .22], { at: [0, 7.62, 50.71], color: structure.metal });
  const glass = gateGlass();
  for (const x of [-18, -12, -6, 0, 6, 12, 18]) {
    gateBay(group, x, glass);
    upperPanels(group, x);
  }
}

function gateBay(group, x, glass) {
  makeBlock(group, [5.5, 4.4, .08], { at: [x, 2.34, 50.75], color: paintColors.paletteCyan_65_3, map: glass });
  makeBlock(group, [5.5, .10, .11], { at: [x, 4.56, 50.82], color: structure.warm, lit: true });
  makeBlock(group, [5.44, .08, .12], { at: [x, 1.4, 50.92], color: paintColors.paletteSky_39_2 });
  for (const offset of [-2.85, -1.41, 0, 1.41, 2.85]) {
    makeBlock(group, [.12, 4.6, .14], { at: [x + offset, 2.35, 50.86], color: structure.metal });
  }
}

function upperPanels(group, x) {
  makeBlock(group, [5.55, 2.53, .09], { at: [x, 9.16, 50.72], color: paintColors.paletteSky_38_3 });
  for (let index = -5; index <= 5; index++) {
    makeBlock(group, [.045, 2.34, .13], { at: [x + index * .49, 9.16, 50.81], color: paintColors.paletteSky_21_2 });
  }
}

function makeFlag(group, side) {
  const x = side * 3.12;
  makeBlock(group, [.12, 6.8, .12], { at: [x, 3.4, 53.0], color: structure.metal });
  const flag = arrivalBanner([x + side * .49, 4.14, 53.0], side);
  group.add(flag.mesh);
  return flag;
}

function buildSign(group) {
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 128;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(10.2, 1.7), new MeshBasicMaterial({ map: texture }));
  mesh.position.set(0, 5.72, 50.92);
  group.add(mesh);
  return { canvas, texture };
}

function dressArrival(club, { flags, visitors, sign }) {
  const color = club.primaryColor, second = club.secondaryColor;
  flags.forEach((flag, index) => flag.mesh.material.color.set(index ? second : color));
  for (const visitor of visitors) applyArrivalWardrobe(visitor, club);
  const { canvas, texture } = sign, paint = canvas.getContext('2d');
  paint.fillStyle = structure.dark;
  paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.fillStyle = color;
  paint.fillRect(0, 0, canvas.width, 9);
  paint.fillStyle = paintColors.paletteCoral_94; paint.textAlign = 'center';
  paint.font = 'bold 50px system-ui'; paint.fillText(club.name.toLocaleUpperCase('tr-TR'), 384, 63, 690);
  paint.font = 'bold 27px system-ui'; paint.fillText('STADYUM GİRİŞİ', 384, 105);
  texture.needsUpdate = true;
}
