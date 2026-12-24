// Paints each player's face once, on the graphics card that shows it. The pictures belong to the head's material and go
// with it; what they are painted from is shared by everybody (face-layers.js).
import { Camera, GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Texture, Vector3, Vector4,
  WebGLRenderTarget } from 'three';
import FACE_COLORS from '../../../data/face-colors.json';
import FACE_RECIPE from '../../../data/face-recipe.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { R } from '../../random.js';
import { BOXES, layersOf, PICTURE, rest } from './face-layers.js';
import { paintFragment, paintVertex } from './face-paint-shader.js';

const { choices } = FACE_RECIPE, { face: PAINT } = SIM_VIEW_DATA.footballer, nothing = new Texture();
const display = color => new Vector3(...color.map(value => value ** (1 / 2.2)));
// several thin hairs over one another hide more than their share
const cover = strength => 1 - (1 - strength) ** 2;

// a few moles, always in the same places on the same man
function spotsOf(seed) {
  const random = R(seed * 977 + 5), count = Math.floor(random() * (PAINT.spots + 1)), { left, right, bottom, top } = PAINT.spotRegion;
  const [small, large] = PAINT.spotSize;
  return Array.from({ length: PAINT.spots }, (_none, index) =>
    new Vector3(left + (right - left) * random(), bottom + (top - bottom) * random(), index < count ? small + (large - small) * random() : .00001));
}

function paintOf(look, colors) {
  const { beardShadow, stubble } = FACE_COLORS, darkness = Math.max(0, Math.min(1, (look.tone - .4) / .55));
  return { skinTone: new Vector3(...colors.skin), rootColor: new Vector3(...colors.root), hairInk: display(colors.hair), greyInk: display(colors.grey),
    beardInk: display(colors.beard), browInk: display(colors.brows), flush: look.flush * (1 - .65 * look.tone), freckles: look.freckles, folds: look.folds, bare: look.bare,
    beardShadow: look.beard === 'none' ? beardShadow.none : beardShadow.grown * Math.min(1, (1 - look.tone) / .4), stubble: stubble[look.beard] * look.beardStrength,
    beardStrength: cover(look.beardStrength), browStrength: cover(look.brows), darkness, greyShare: look.grey, eyeColor: choices.eyes.indexOf(look.eyes), browShape: choices.browShape.indexOf(look.browShape), spots: spotsOf(look.spots) };
}

function createEasel() {
  const uniforms = Object.fromEntries(['skinSheet', 'hairSheet', 'beardSheet', 'browSheet', 'eyeSheet', 'bearded'].map(name => [name, { value: null }]));
  for (const [part, box] of Object.entries(BOXES)) uniforms[`${part}Box`] = { value: new Vector4(...box) };
  for (const name of Object.keys(paintOf({ tone: 0, spots: 1 }, { skin: [], root: [], hair: [], grey: [], beard: [], brows: [] }))) uniforms[name] = { value: null };
  const brush = kind => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: paintVertex, fragmentShader: paintFragment[kind], uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const canvas = new Mesh(new PlaneGeometry(2, 2)), scene = new Scene();
  canvas.frustumCulled = false;
  scene.add(canvas);
  return { uniforms, brushes: { color: brush('color'), relief: brush('relief') }, canvas, scene, camera: new Camera() };
}

const settings = { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter };
const kinds = { color: { colorSpace: SRGBColorSpace, anisotropy: 4 }, relief: { colorSpace: NoColorSpace, anisotropy: 2 } };

// three.js keeps its place when a picture is painted in the middle of another one, as its mirrors do
function paint(renderer, easel, kind) {
  const target = new WebGLRenderTarget(PICTURE, PICTURE, { ...settings, ...kinds[kind] }), before = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
  easel.canvas.material = easel.brushes[kind];
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(target);
  renderer.render(easel.scene, easel.camera);
  renderer.setRenderTarget(before);
  renderer.shadowMap.autoUpdate = shadows;
  return target;
}

let resting;
function restLater() {
  clearTimeout(resting);
  resting = setTimeout(rest, PAINT.restMs);
}

const easels = new WeakMap();
function paintFace(renderer, { look, colors }, layers) {
  if (!easels.has(renderer)) easels.set(renderer, createEasel());
  const easel = easels.get(renderer), { uniforms } = easel;
  for (const [name, value] of Object.entries(paintOf(look, colors))) uniforms[name].value = value;
  for (const part of ['skin', 'hair', 'beard', 'brow']) uniforms[`${part}Sheet`].value = layers[part] ?? nothing;
  Object.assign(uniforms.eyeSheet, { value: layers.eyes });
  uniforms.bearded.value = Boolean(layers.beard);
  const painted = { color: paint(renderer, easel, 'color'), relief: paint(renderer, easel, 'relief') };
  restLater();
  return painted;
}

export const facesReady = look => Boolean(layersOf(look));

/* The head shows its plain skin tone until its layers are here; the first picture after that is drawn with its face. */
export function paintWhenSeen(mesh, identity) {
  let painted = false;
  mesh.onBeforeRender = renderer => {
    const layers = !painted && layersOf(identity.look);
    if (!layers) return;
    const { color, relief } = paintFace(renderer, identity, layers);
    painted = true;
    mesh.material.userData.wear({ color: color.texture, relief: relief.texture });
    mesh.material.addEventListener('dispose', () => [color, relief].forEach(target => target.dispose()));
  };
}
