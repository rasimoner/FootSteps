// Face, eyes and the painted part of the hair. The picture holds colour, its alpha holds where hair grows,
// the relief picture holds the fine normal and how open each point is to the sky.
import { Color, MeshStandardMaterial, Texture, Vector2 } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { shaderTools } from './kit-shader.js';
import { lightSurface } from './surface-lighting.js';
import { stadiumReflections } from './stadium-light.js';
import { skinDarkness } from './kit-material.js';

const { footballerLight: LIGHT } = SIM_VIEW_DATA;
const vertex = { declare: '\nvarying vec3 vBind;', assign: '\nvBind = position;' };

const declarations = shaderTools + /* glsl */`
varying vec3 vBind;
uniform vec3 skinTone; uniform float pictureReady;
float surfaceRoughness, skinAmount, relief, hairAmount, shine;
const vec4 eyeTile = vec4(.4455, .884, .5545, .993);
`;

// The lids cover part of the iris, so it is drawn larger than the picture has it. The eyes mirror little of the sky,
// which would wash their colour out; a painted light on the edge of the pupil keeps them alive.
const color = /* glsl */`
vec2 inEye = step(eyeTile.xy, vMapUv) * step(vMapUv, eyeTile.zw);
float eyeAmount = inEye.x * inEye.y;
vec2 gaze = (vMapUv - (eyeTile.xy + eyeTile.zw) * .5) * eyeAmount;
vec4 surfaceTexel = mix(vec4(.5, .5, 1., 1.), texture2D(normalMap, vNormalMapUv), pictureReady);
vec4 picture = mix(vec4(skinTone, 1.), texture2D(map, vMapUv - gaze * .22), pictureReady);
float openness = surfaceTexel.b;
relief = 0.;
hairAmount = clamp((1. - picture.a) * 2.02, 0., 1.);
float catchlight = eyeAmount * smoothstep(.0078, .0042, length(gaze - vec2(-.011, .013)));
diffuseColor.rgb = picture.rgb * (1. + .3 * eyeAmount) + catchlight;
skinAmount = (1. - hairAmount) * (1. - eyeAmount);
float forehead = exp(-pow(vBind.x / .026, 2.)) * smoothstep(1.6, 1.64, vBind.y);
shine = 1. - .8 * hairAmount - .75 * eyeAmount;
surfaceRoughness = mix(mix(.52 - .1 * forehead, .62, hairAmount), .1, eyeAmount);
`;

// `wear` puts the painted pictures on (face-painter.js); until then the head is its plain skin tone
export function createSkinMaterial(tone) {
  const material = new MeshStandardMaterial({ map: new Texture(), normalMap: new Texture(), normalScale: new Vector2(1, 1),
    envMap: stadiumReflections(), envMapIntensity: LIGHT.reflection });
  const skinTone = new Color().fromArray(tone), ready = { value: 0 };
  const uniforms = { skinTone: { value: skinTone }, skinDarkness: { value: skinDarkness(skinTone) }, pictureReady: ready };
  material.userData.wear = ({ color: map, relief: normalMap }) => {
    Object.assign(material, { map, normalMap });
    ready.value = 1;
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '');
    lightSurface(shader, { vertex, declarations, color });
  };
  material.customProgramCacheKey = () => 'footballer-skin';
  material.userData.outlineParameters = { visible: false };
  return material;
}
