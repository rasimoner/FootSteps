/* The photo studio of the portraits. The sitter is the footballer of the match, so a portrait and the pitch show the
   same man; only his face is changed from one picture to the next. The shirt under a face is a picture of its own, which
   takes any club's colours (ui/player-portrait.css): here it only hides what is behind it and casts its shadow. */
import { DirectionalLight, Euler, HemisphereLight, Matrix4, PCFShadowMap, PerspectiveCamera, Quaternion, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import PORTRAIT_STUDIO from '../../../data/portrait-studio.json';
import { lookOf } from '../../players/face-look.js';
import { changeFace, dressFootballer, faceArrives, loadFootballerModel } from '../footballer/footballer-model.js';
import { fetchRig } from '../match3d/newview/rig.js';
import { createRuntime } from '../match3d/newview/runtime.js';
import { releaseCareerActor } from '../sim/roster-model-detail.js';

const { camera: CAMERA, sun: SUN, sky: SKY, edgeLights, pose, cloth } = PORTRAIT_STUDIO;

function directional({ color, strength, position }) {
  const light = new DirectionalLight(color, strength);
  light.position.set(...position);
  return light;
}

function sunlight() {
  const sun = directional(SUN);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow, { bias: -.0006, normalBias: .012 });
  Object.assign(sun.shadow.camera, { left: -.6, right: .6, top: 2.4, bottom: .6, near: 2, far: 30 });
  return sun;
}

// yaw and pitch are how far a bone turns from the way it was modelled
function turnBone({ actor, skeleton }, name, [yaw, pitch]) {
  const bone = actor.bones[name];
  actor.model.updateMatrixWorld(true);
  const modelled = new Matrix4().copy(skeleton.boneInverses[skeleton.bones.indexOf(bone)]).invert();
  const wanted = new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ')).multiply(new Quaternion().setFromRotationMatrix(modelled));
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new Quaternion()).invert().multiply(wanted));
}

// a keeper's kit carries no sponsor text; without a number, a name and a crest the shirt is plain
export const plainKit = (shirt, trim, stripe) => ({ shirt, trim, stripe: stripe ?? trim, stripes: Number(Boolean(stripe)), shorts: shirt, socks: shirt,
  sockTrim: trim, boot: shirt, sole: shirt, glove: shirt, number: shirt, numberEdge: shirt });

// nearest to the camera whatever he wears on his head
function lookClosely({ body }) {
  const detail = body.userData.portraitDetail, near = detail.levels.at(-1);
  detail.level = detail.levels.length - 1;
  body.geometry = detail.lining.geometry = near.body;
  detail.surface.geometry = near.head;
  detail.lining.visible = true;
  if (detail.hair) detail.hair.visible = true;
}

export function seatSitter({ rig, model }, { face, kit = plainKit(cloth, cloth) }) {
  const scene = new Scene(), runtime = createRuntime({ scene, rig, ramp: null });
  scene.add(new HemisphereLight(SKY.above, SKY.below, SKY.strength), sunlight(), ...edgeLights.map(directional));
  const actor = runtime.addPlayer({ key: 'sitter', id: 1, side: 'user', name: '', role: 'CM', no: '', kit });
  dressFootballer(actor, model, { face });
  lookClosely(actor);
  for (const [name, action] of Object.entries(actor.A)) action.setEffectiveWeight(Number(name === 'idle'));
  actor.mixer.setTime(0);
  for (const [name, angles] of Object.entries(pose)) turnBone({ actor, skeleton: actor.body.skeleton }, name, angles);
  return { scene, actor };
}

export function openRenderer(side) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(side, side, false);
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  Object.assign(renderer.shadowMap, { enabled: true, type: PCFShadowMap });
  return renderer;
}

export function studioCamera() {
  const camera = new PerspectiveCamera(CAMERA.fieldOfView, 1, .05, 40);
  camera.position.set(...CAMERA.position);
  camera.lookAt(...CAMERA.target);
  return camera;
}

// the picture in its final size, smoothed from the larger one that was drawn
export function develop(canvas, side) {
  const picture = Object.assign(document.createElement('canvas'), { width: side, height: side }), paint = picture.getContext('2d');
  paint.imageSmoothingQuality = 'high';
  paint.drawImage(canvas, 0, 0, side, side);
  return picture;
}

/* Opens the studio; throws when the device cannot draw it. `photograph(face)` resolves with a canvas. */
export async function openPortraitStudio({ side, oversampling } = PORTRAIT_STUDIO) {
  const [rig, model] = await Promise.all([fetchRig(), loadFootballerModel()]), renderer = openRenderer(side * oversampling), camera = studioCamera();
  let sitting = null;
  function sit(face) {
    if (!sitting) {
      sitting = seatSitter({ rig, model }, { face });
      for (const { material } of [sitting.actor.body, sitting.actor.body.userData.portraitDetail.lining]) material.colorWrite = false;
      return () => {};
    }
    const giveBack = changeFace(sitting.actor, model, face);
    lookClosely(sitting.actor);
    return giveBack;
  }
  return {
    async photograph(face) {
      await faceArrives(lookOf(face));
      const giveBack = sit(face);
      renderer.render(sitting.scene, camera);
      if (renderer.getContext().isContextLost()) throw new Error('The studio lost its graphics memory.');
      const picture = develop(renderer.domElement, side);
      giveBack();
      return picture;
    },
    close() {
      if (sitting) releaseCareerActor(sitting.actor.body);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
