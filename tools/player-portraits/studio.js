/* The photo studio behind tools/build-player-portraits.mjs; it runs in a browser page. The sitter is the footballer of
   the match, so a portrait and the pitch show the same man. A face is photographed without its shirt, and the shirt
   once without a face, as a silhouette, the parts in the second colour and the light on the cloth. */
import * as THREE from 'three';
import { dressFootballer, loadFootballerModel } from '../../src/core/presentation/footballer/footballer-model.js';
import { loadRig } from '../../src/core/presentation/match3d/newview/rig.js';
import { createRuntime } from '../../src/core/presentation/match3d/newview/runtime.js';
import rigAsset from '../../src/assets/models/footballer-rig.json';

const PICTURE = { side: 400, oversampling: 4, quality: .86 };
const CAMERA = { fieldOfView: 8.8, position: [.03, 1.61, 3.24], target: [.03, 1.561, 0] };
const SUN = { color: '#fff4de', strength: 2.5, position: [-6, 5, 8] };
const SKY = { above: '#eaf4ff', below: '#5f8f57', strength: .9 };
// from behind: they part dark hair and shoulders from a dark screen
const EDGE_LIGHTS = [['#dfeaff', 3.2, [5, 4, -5]], ['#ffd9b0', 1.4, [-6, 3, -4]]];
// how far each bone turns from the way it was modelled: yaw, pitch
const POSE = { Spine: [-.2, 0], Spine1: [-.2, 0], Spine2: [-.2, 0], Neck: [-.1, .02], Head: [-.03, -.02] };
const CLOTH = '#b4b4b4', INK = '#000000';

const model = await loadFootballerModel();
const side = PICTURE.side * PICTURE.oversampling;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(side, side, false);
renderer.setClearColor(0, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(CAMERA.fieldOfView, 1, .05, 40);
camera.position.set(...CAMERA.position);
camera.lookAt(...CAMERA.target);

function directional([color, strength, position]) {
  const light = new THREE.DirectionalLight(color, strength);
  light.position.set(...position);
  return light;
}

function sunlight() {
  const sun = directional([SUN.color, SUN.strength, SUN.position]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow, { bias: -.0006, normalBias: .012 });
  Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 2.4, bottom: -1.2, near: 2, far: 30 });
  return sun;
}

function turnBone({ actor, skeleton }, name, [yaw, pitch]) {
  const bone = actor.bones[name];
  actor.model.updateMatrixWorld(true);
  const modelled = new THREE.Matrix4().copy(skeleton.boneInverses[skeleton.bones.indexOf(bone)]).invert();
  const wanted = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')).multiply(new THREE.Quaternion().setFromRotationMatrix(modelled));
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wanted));
}

const picturesReady = scene => {
  let ready = true;
  scene.traverse(({ material }) => { if ([material?.map, material?.normalMap].some(texture => texture && !texture.image)) ready = false; });
  return ready;
};

async function untilPicturesReady(scene) {
  while (!picturesReady(scene)) await new Promise(resolve => setTimeout(resolve, 30));
  // the head switches from its plain tone to its picture one step after the pictures are there
  await new Promise(resolve => setTimeout(resolve, 30));
}

// A keeper's kit carries no sponsor text; without a number, a name and a crest the shirt is plain.
const plainKit = (shirt, trim, stripe) => ({ shirt, trim, stripe: stripe ?? trim, stripes: Number(Boolean(stripe)), shorts: shirt, socks: shirt,
  sockTrim: trim, boot: shirt, sole: shirt, glove: shirt, number: shirt, numberEdge: shirt });

// The knit is finer than the pixels of a portrait and would only shimmer: the cloth is photographed without it.
function smoothKnit(material) {
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    compile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('const float reliefMetres = .1;', 'const float reliefMetres = 0.;');
  };
  material.customProgramCacheKey = () => 'portrait-kit';
}

async function seat(face, kit) {
  const scene = new THREE.Scene(), rig = loadRig(rigAsset);
  scene.add(new THREE.HemisphereLight(SKY.above, SKY.below, SKY.strength), sunlight(), ...EDGE_LIGHTS.map(directional));
  const runtime = createRuntime({ scene, rig, ramp: null });
  const actor = runtime.addPlayer({ key: 'sitter', id: 1, side: 'user', name: '', role: 'CM', no: '', kit });
  dressFootballer(actor, model, { face });
  smoothKnit(actor.body.material);
  const { levels, surface: head, lining, hair } = actor.body.userData.portraitDetail, { near } = { near: levels[2] };
  actor.body.geometry = lining.geometry = near.body;
  head.geometry = near.head;
  lining.visible = true;
  if (hair) hair.visible = true;
  for (const [name, action] of Object.entries(actor.A)) action.setEffectiveWeight(Number(name === 'idle'));
  actor.mixer.setTime(0);
  for (const [name, angles] of Object.entries(POSE)) turnBone({ actor, skeleton: actor.body.skeleton }, name, angles);
  await untilPicturesReady(scene);
  return { scene, shirt: [actor.body, lining], head: [head, ...(hair ? [hair] : [])] };
}

function photograph(scene) {
  renderer.render(scene, camera);
  const canvas = Object.assign(document.createElement('canvas'), { width: PICTURE.side, height: PICTURE.side }), paint = canvas.getContext('2d');
  paint.imageSmoothingQuality = 'high';
  paint.drawImage(renderer.domElement, 0, 0, PICTURE.side, PICTURE.side);
  return canvas;
}

// what is left out still hides what is behind it and casts its shadow, unless it is put away altogether
const leaveOut = meshes => { for (const { material } of meshes) material.colorWrite = false; };
const putAway = meshes => { for (const { material } of meshes) Object.assign(material, { colorWrite: false, depthWrite: false }); };

async function webp(canvas) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', PICTURE.quality));
  return new Promise(resolve => Object.assign(new FileReader(), { onload: ({ target }) => resolve(target.result.split(',')[1]) }).readAsDataURL(blob));
}

async function face(index) {
  const { scene, shirt } = await seat(index, plainKit(CLOTH, CLOTH));
  leaveOut(shirt);
  return webp(photograph(scene));
}

async function shirtPixels(kit) {
  const { scene, head } = await seat(0, kit);
  putAway(head);
  const canvas = photograph(scene);
  return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
}

function layer(pixelAt) {
  const canvas = Object.assign(document.createElement('canvas'), { width: PICTURE.side, height: PICTURE.side }), paint = canvas.getContext('2d');
  const image = paint.createImageData(PICTURE.side, PICTURE.side);
  for (let at = 0; at < image.data.length; at += 4) {
    const [tone, alpha] = pixelAt(at);
    image.data.set([tone, tone, tone, Math.round(255 * Math.min(1, Math.max(0, alpha)))], at);
  }
  paint.putImageData(image, 0, 0);
  return webp(canvas);
}

function usualBrightness(pixels) {
  const solid = [];
  for (let at = 0; at < pixels.length; at += 4) if (pixels[at + 3] === 255) solid.push(pixels[at + 1]);
  return solid.sort((a, b) => a - b)[Math.floor(solid.length * .6)];
}

// Black or white over the flat colour gives it the folds and the light of the cloth.
const SHADE = { darkest: .8, brightest: .45, shine: .8 };
function shadeAt(pixels, usual) {
  return at => {
    const light = pixels[at + 1] / usual;
    return light < 1 ? [0, Math.min(SHADE.darkest, 1 - light)] : [255, Math.min(SHADE.brightest, (light - 1) * SHADE.shine)];
  };
}

// The same shirt with its second colour in black: what got darker is where that colour goes.
const inkAt = (plain, inked) => at => [0, plain[at + 1] ? (1 - inked[at + 1] / plain[at + 1]) * 1.08 : 0];

async function shirt() {
  const plain = await shirtPixels(plainKit(CLOTH, CLOTH));
  const trimmed = await shirtPixels(plainKit(CLOTH, INK)), striped = await shirtPixels(plainKit(CLOTH, INK, INK));
  return { shirt: await layer(at => [0, plain[at + 3] / 255]), 'shirt-trim': await layer(inkAt(plain, trimmed)),
    'shirt-stripes': await layer(inkAt(plain, striped)), 'shirt-shade': await layer(shadeAt(plain, usualBrightness(plain))) };
}

window.portraitStudio = { face, shirt };
