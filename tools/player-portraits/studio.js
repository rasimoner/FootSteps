/* The studio of the game (src/core/presentation/portraits/portrait-studio.js) for tools/build-player-portraits.mjs; it
   runs in a browser page. Beside the faces it photographs the shirt once without a face, as a silhouette, the parts in
   the second colour and the light on the cloth, and the outline that stands in for a face still to be taken. */
import PORTRAIT_STUDIO from '../../src/data/portrait-studio.json';
import { loadFootballerModel } from '../../src/core/presentation/footballer/footballer-model.js';
import { fetchRig } from '../../src/core/presentation/match3d/newview/rig.js';
import { develop, openPortraitStudio, openRenderer, plainKit, seatSitter, studioCamera } from '../../src/core/presentation/portraits/portrait-studio.js';

const SIDE = 400, OVERSAMPLING = 4, INK = '#000000', { cloth: CLOTH, quality } = PORTRAIT_STUDIO;
const studio = await openPortraitStudio({ side: SIDE, oversampling: OVERSAMPLING });
const [rig, model] = await Promise.all([fetchRig(), loadFootballerModel()]), renderer = openRenderer(SIDE * OVERSAMPLING), camera = studioCamera();

// The knit is finer than the pixels of a portrait and would only shimmer: the cloth is photographed without it.
function smoothKnit(material) {
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    compile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('const float reliefMetres = .1;', 'const float reliefMetres = 0.;');
  };
  material.customProgramCacheKey = () => 'portrait-kit';
}

const pixelsOf = canvas => canvas.getContext('2d').getImageData(0, 0, SIDE, SIDE).data;

function shirtPixels(kit) {
  const { scene, actor } = seatSitter({ rig, model }, { face: 0, kit }), { surface, hair } = actor.body.userData.portraitDetail;
  smoothKnit(actor.body.material);
  for (const mesh of [surface, hair]) mesh.removeFromParent();
  renderer.render(scene, camera);
  return pixelsOf(develop(renderer.domElement, SIDE));
}

async function webp(canvas) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
  return new Promise(resolve => Object.assign(new FileReader(), { onload: ({ target }) => resolve(target.result.split(',')[1]) }).readAsDataURL(blob));
}

function layer(pixelAt) {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE }), paint = canvas.getContext('2d'), image = paint.createImageData(SIDE, SIDE);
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
  const plain = shirtPixels(plainKit(CLOTH, CLOTH)), trimmed = shirtPixels(plainKit(CLOTH, INK)), striped = shirtPixels(plainKit(CLOTH, INK, INK));
  return { shirt: await layer(at => [0, plain[at + 3] / 255]), 'shirt-trim': await layer(inkAt(plain, trimmed)),
    'shirt-stripes': await layer(inkAt(plain, striped)), 'shirt-shade': await layer(shadeAt(plain, usualBrightness(plain))) };
}

async function outline(face) {
  const pixels = pixelsOf(await studio.photograph(face));
  return layer(at => [0, pixels[at + 3] / 255]);
}

window.portraitStudio = { face: async index => webp(await studio.photograph(index)), shirt, outline };
