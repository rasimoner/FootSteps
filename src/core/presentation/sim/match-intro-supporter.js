import { paintColors } from '../../paint-colors.generated.js';
import { AnimationMixer, CanvasTexture, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, TorusGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { footballerBody } from '../santra/footballer-body.js';
import { introArrivalWalker } from './match-intro-direction.js';
import { syncCareerPose } from './career-footballer.js';

const wardrobe = [
  { trousers: paintColors.paletteSky_25, shoes: paintColors.paletteSky_50, jacket: paintColors.paletteSky_20_3, pattern: 'panels' },
  { trousers: paintColors.paletteSky_28, shoes: paintColors.paletteCoral_78, jacket: paintColors.paletteSky_16_3, pattern: 'scarf' },
  { trousers: paintColors.paletteSky_21_3, shoes: paintColors.paletteLime_70, jacket: paintColors.paletteGreen_37, pattern: 'stripes' },
  { trousers: paintColors.paletteSky_28_2, shoes: paintColors.paletteCoral_53, jacket: paintColors.paletteSky_22_2, pattern: 'panels' },
];
const scarfGeometry = new TorusGeometry(.088, .021, 7, 18);
const bagGeometry = new RoundedBoxGeometry(.278, .342, .16, 2, .048);

export function addArrivalSupporter(group, rig, index) {
  const source = rig.newInstance();
  const mixer = new AnimationMixer(source.group);
  mixer.clipAction(rig.clips.walk).play();
  const texture = createClothing();
  const body = footballerBody(index % 12, texture, 'spectator');
  body.castShadow = true; body.receiveShadow = true; body.material.shininess = 4;
  const model = new Group();
  model.add(body, source.group);
  model.scale.setScalar(.89 + index % 5 * .042);
  const accessories = dressSupporter(body, index);
  group.add(model);
  return { model, body, bones: source.bones, mixer, texture, accessories, index };
}

function dressSupporter(body, index) {
  const torso = body.skeleton.bones[1];
  const scarf = accessory(torso, scarfGeometry, [0, .478, 0]);
  scarf.rotation.x = Math.PI / 2;
  if (index % 3 !== 0) return { scarf };
  const bag = accessory(torso, bagGeometry, [0, .224, -.167]);
  bag.material.color.set(paintColors.paletteSky_16_4);
  return { scarf, bag };
}

function accessory(torso, geometry, point) {
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ roughness: .84 }));
  mesh.castShadow = true;
  mesh.position.set(...point);
  torso.add(mesh);
  return mesh;
}

function createClothing() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function applyArrivalWardrobe(visitor, club) {
  const outfit = wardrobe[introArrivalWalker(visitor.index, 0).outfit];
  const texture = visitor.texture, canvas = texture.image, paint = canvas.getContext('2d');
  const team = { main: club.primaryColor, trim: club.secondaryColor };
  paintCloth(paint, outfit, team);
  paintPalette(paint, outfit, team);
  visitor.accessories.scarf.material.color.set(team.trim);
  texture.needsUpdate = true;
}

function paintCloth(paint, outfit, team) {
  paint.fillStyle = outfit.jacket; paint.fillRect(0, 0, 256, 256);
  if (outfit.pattern === 'stripes') teamStripes(paint, team);
  if (outfit.pattern === 'panels') jacketPanels(paint, team.main);
  if (outfit.pattern === 'scarf') shoulderScarf(paint, team);
  for (let y = 2; y < 245; y += 4) {
    paint.fillStyle = y % 12 === 2 ? paintColors.paletteNeutral_0_20 : paintColors.paletteNeutral_100_37;
    paint.fillRect(0, y, 256, 1);
  }
}

function teamStripes(paint, team) {
  paint.fillStyle = team.main; paint.fillRect(0, 0, 256, 244);
  paint.fillStyle = team.trim;
  for (let x = 8; x < 256; x += 33) paint.fillRect(x, 0, 13, 244);
}

function jacketPanels(paint, color) {
  paint.fillStyle = color; paint.fillRect(0, 27, 256, 69);
  paint.fillStyle = paintColors.paletteNeutral_0_21; paint.fillRect(0, 96, 256, 5);
  paint.fillStyle = paintColors.paletteNeutral_100_38; paint.fillRect(0, 33, 256, 2);
}

function shoulderScarf(paint, team) {
  paint.fillStyle = team.trim; paint.fillRect(150, 0, 37, 139);
  paint.fillStyle = team.main;
  for (let y = 8; y < 139; y += 21) paint.fillRect(150, y, 37, 8);
}

function paintPalette(paint, outfit, team) {
  for (const [index, color] of [outfit.trousers, outfit.shoes, outfit.pattern === 'stripes' ? team.trim : outfit.jacket].entries()) {
    paint.fillStyle = color; paint.fillRect(42 + 60 * index, 246, 49, 10);
  }
}

export function walkArrivalSupporter(visitor, progress) {
  const walk = introArrivalWalker(visitor.index, progress);
  visitor.mixer.setTime(walk.seconds);
  syncCareerPose(visitor);
  visitor.model.position.set(walk.x, 0, walk.z);
  visitor.model.rotation.y = walk.heading;
}
