import * as THREE from 'three';
import { createRuntime } from './core/presentation/match3d/newview/runtime.js';
import { loadRig } from './core/presentation/match3d/newview/rig.js';
import { replacePilotKitMaterial } from './core/presentation/sim/fictional-kit-pilot.js';
import { simulationSceneKit } from './core/presentation/sim/scene-kits.js';
import { attachReferenceHead, loadReferenceHead } from './core/presentation/sim/fictional-head-reference.js';
import { attachFictionalHead, loadFictionalHead } from './core/presentation/sim/fictional-head-pilot.js';

const canvas = document.querySelector('canvas');
const [rigData, reference, face] = await Promise.all([
  fetch(new URL('./assets/models/footballer-rig.json', import.meta.url)).then(response => response.json()),
  loadReferenceHead(),
  loadFictionalHead(),
]);
const rig = loadRig(rigData);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#283d32');
addStageLight(scene);
const ramp = new THREE.DataTexture(new Uint8Array([75, 145, 215, 255]), 4, 1, THREE.RedFormat);
ramp.needsUpdate = true;
const runtime = createRuntime({ scene, rig, ramp });
const person = { teamId: 'user', slot: 'CM' };
const kit = simulationSceneKit({ primaryColor: '#6512f0', secondaryColor: '#f8f1e4' }, person);
const base = { key: 'user:6', id: 6, side: 'user', name: 'Burak', role: 'CM', no: 8, kit };
const before = runtime.addPlayer({ ...base, closeupSkin: reference.tone, closeupKit: true });
const after = runtime.addPlayer({ ...base, closeupSkin: face.tone, closeupKit: true, silhouettePilot: true, refinedNeck: true });
attachReferenceHead(before, reference);
attachFictionalHead(after, face);
replacePilotKitMaterial(before);
replacePilotKitMaterial(after);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(940, 480, false);
renderer.setScissorTest(true);
const camera = new THREE.PerspectiveCamera(27, 470 / 480, .01, 50);
const pose = document.querySelector('#pose');
const shot = document.querySelector('#framing');
const motion = document.querySelector('#motion');
const poseFractions = { idle: .30, run: .38, cheer: .42 };
function paint() {
  const angle = .12 + Number(pose.value) * 1.00;
  renderPlayer(before, { x: 0, angle });
  renderPlayer(after, { x: 470, angle });
  canvas.dataset.ready = 'true';
  canvas.dataset.faces = String(face.i.length / 3);
}
function renderPlayer(actor, { x, angle }) {
  before.model.visible = actor === before;
  after.model.visible = actor === after;
  actor.model.position.set(0, 0, 0);
  const name = motion.value;
  for (const [key, action] of Object.entries(actor.A)) action.setEffectiveWeight(Number(key === name));
  actor.model.rotation.y = .13;
  actor.mixer.setTime(rig.clips[name].duration * poseFractions[name]);
  setPilotCamera({ angle, far: shot.value === 'full', pose: name });
  renderer.setViewport(x, 0, 470, 480);
  renderer.setScissor(x, 0, 470, 480);
  renderer.render(scene, camera);
}
function setPilotCamera({ angle, far, pose: name }) {
  const raisedArms = far && name === 'cheer';
  const distance = raisedArms ? 4.80 : far ? 4.35 : 1.65;
  camera.position.set(Math.sin(angle) * distance, far ? 1.34 : 1.71, Math.cos(angle) * distance);
  camera.lookAt(0, raisedArms ? .94 : far ? .84 : 1.47, .03);
}
function addStageLight(stage) {
  stage.add(new THREE.HemisphereLight('#ffffff', '#a2c2aa', 2.1));
  const key = new THREE.DirectionalLight('#fff2de', 2.25);
  key.position.set(-1.7, 3.8, 4.4);
  const rim = new THREE.DirectionalLight('#acc8fa', 1.4);
  rim.position.set(2, 2, -1.8);
  stage.add(key, rim);
}
pose.addEventListener('input', paint);
shot.addEventListener('input', paint);
motion.addEventListener('input', paint);
paint();
