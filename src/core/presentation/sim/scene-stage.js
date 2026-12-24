import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { buildStadium } from '../match3d/newview/stadium.js';
import { loadRig } from '../match3d/newview/rig.js';
import { BALL_R, createRuntime, analyseGait } from '../match3d/newview/runtime.js';
import { createMatchBall } from '../match3d/newview/ball.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { createMatchBallMaterial, matchBallGeometry } from '../footballer/match-ball.js';
import { loadTurfPicture } from '../santra/turf-picture.js';
import { equipPicture } from './scene-picture.js';

export { drawScenePicture } from './scene-picture.js';

let assets;

export function loadSimulationSceneAssets() {
  assets ??= Promise.all([loadPlayerData(), loadTurfPicture()]).then(([data,grass]) => {
    const rig = loadRig(data), gait = {};
    for (const name of ['walk', 'run', 'sprint']) gait[name] = analyseGait(rig.newInstance().group, rig.clips[name]);
    return { rig, gait, grass };
  });
  return assets;
}

async function loadPlayerData() {
  const response = await fetch(new URL('../../../assets/models/footballer-rig.json', import.meta.url));
  if (!response.ok) throw new Error(`Footballer rig: ${response.status}`);
  return response.json();
}

export function createSimulationStage(canvas, loaded) {
  const settings = SIM_VIEW_DATA.renderer, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, settings.maximumPixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, 0.1, 400);
  scene.background = new THREE.Color(settings.background);
  scene.fog = new THREE.Fog(settings.background, settings.fogNear, settings.fogFar);
  camera.layers.enable(1);
  const stadium = buildStadium({ scene, renderer, grass: loaded.grass, surroundings: SIM_VIEW_DATA.backdrop.layer });
  const runtime = createRuntime({ scene, ...loaded, ramp: stadium.toonRamp, numberTexture: simulationNumberTexture,
    stride: SIM_VIEW_DATA.pose.stride, retainPoseBase: true });
  const { ball, shadow } = createMatchBall({ ramp: stadium.toonRamp, noOutline: stadium.noOutline });
  refineBall(ball);
  scene.add(ball, shadow);
  const outline = new OutlineEffect(renderer, { defaultThickness: settings.outlineThickness, defaultColor: [0.05, 0.06, 0.08] });
  return equipPicture({ scene, camera, renderer, stadium, runtime, ball, shadow, outline, openingRig: loaded.rig });
}

function refineBall(ball) {
  ball.geometry.dispose();
  ball.material.map.dispose();
  ball.material.dispose();
  ball.geometry = matchBallGeometry(BALL_R);
  ball.material = createMatchBallMaterial();
}

function simulationNumberTexture(number, kit) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const paint = canvas.getContext('2d');
  paint.font = '800 100px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  paint.textAlign = 'center'; paint.textBaseline = 'middle'; paint.lineWidth = 10;
  paint.strokeStyle = kit.numberEdge; paint.strokeText(String(number), 64, 70);
  paint.fillStyle = kit.number; paint.fillText(String(number), 64, 70);
  return new THREE.CanvasTexture(canvas);
}
