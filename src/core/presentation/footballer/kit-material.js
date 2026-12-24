// One physically lit material dresses the whole body: shirt, shorts, socks, boots and skin (kit-shader.js).
import { Color, DoubleSide, MeshStandardMaterial, Vector2 } from 'three';
import { paintColors } from '../../paint-colors.generated.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { kitColor, kitDeclarations, kitVertex } from './kit-shader.js';
import { lightSurface } from './surface-lighting.js';
import { stadiumReflections } from './stadium-light.js';

const { footballerLight: LIGHT } = SIM_VIEW_DATA;
const designs = { plain: 0, stripes: 1, halves: 2, sleeves: 3, band: 4, sash: 5, hoops: 6 };

export const shirtDesign = kit => kit.design ?? (kit.stripes ? 'stripes' : 'plain');

const uniform = value => ({ value });
const paint = value => uniform(new Color(value));

export function skinDarkness(tone) {
  const { r, g, b } = new Color(tone);
  const brightness = r * .3 + g * .6 + b * .1;
  return 1 - Math.min(1, Math.max(0, (brightness - .06) / .34));
}

export function kitUniforms({ kit, skin, lettering }) {
  const boot = new Color(kit.boot);
  const bootTrim = boot.getHSL({}).l > .5 ? paintColors.paletteSky_12_4 : paintColors.paletteNeutral_100_8;
  return {
    shirtColor: paint(kit.shirt), secondColor: paint(kit.stripe), trimColor: paint(kit.trim),
    shortsColor: paint(kit.shorts), shortsTrimColor: paint(kit.shorts === kit.shirt ? kit.stripe : kit.shirt),
    sockColor: paint(kit.socks), sockTrimColor: paint(kit.sockTrim),
    bootColor: uniform(boot), bootTrimColor: paint(bootTrim), soleColor: paint(kit.sole), skinColor: paint(skin),
    shirtDesign: uniform(designs[shirtDesign(kit)]),
    keeper: uniform(Number(Boolean(kit.glove))), gloveColor: paint(kit.glove ?? kit.trim), lettering: uniform(lettering), skinDarkness: uniform(skinDarkness(skin)),
  };
}

export function createKitMaterial(look, surfaceMap) {
  const material = new MeshStandardMaterial({ normalMap: surfaceMap, normalScale: new Vector2(LIGHT.folds, LIGHT.folds), shadowSide: DoubleSide,
    envMap: stadiumReflections(), envMapIntensity: LIGHT.reflection });
  const uniforms = kitUniforms(look);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    lightSurface(shader, { vertex: kitVertex, declarations: kitDeclarations, color: kitColor });
  };
  material.customProgramCacheKey = () => 'footballer-kit';
  // arms and legs take on the skin of another face
  material.userData.tint = skin => {
    uniforms.skinColor.value.set(skin);
    uniforms.skinDarkness.value = skinDarkness(skin);
  };
  material.userData.outlineParameters = { visible: false };
  return material;
}
