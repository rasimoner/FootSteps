// Hair cards: the shader draws strands of its own on every card and lights them along their length
// (Kajiya and Kay), with a white and a tinted highlight.
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { filmicTone } from './surface-lighting.js';

const { footballerLight: LIGHT } = SIM_VIEW_DATA;
const vector = values => `vec3(${values.map(value => Number(value).toFixed(4)).join(', ')})`;

const declare = /* glsl */`
attribute vec3 along; attribute vec4 strand;
uniform float cardWidth;
varying vec3 vAlong; varying vec4 vStrand;`;

const project = /* glsl */`
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
vAlong = normalize((modelViewMatrix * vec4(along, 0.)).xyz);
vStrand = strand;
vec3 sideways = normalize(cross(vAlong, normalize(-mvPosition.xyz)) + 1e-5);
mvPosition.xyz += sideways * strand.x * cardWidth * mix(1., .55, strand.y);
gl_Position = projectionMatrix * mvPosition;
`;

const strandDrawing = /* glsl */`
varying vec3 vAlong; varying vec4 vStrand;
uniform vec3 hairColor, greyColor; uniform float curl, greyShare;
const float strandsPerCard = 7.;
float cardNoise(float value) { return fract(sin(value * 91.7 + vStrand.w * 437.3) * 4375.5); }

// x: how much of the pixel a strand covers, y: that strand's own tone
vec2 drawnStrand() {
  float along = vStrand.y, wave = curl * .42 * sin(along * 17. + vStrand.w * 40.) * smoothstep(0., .25, along);
  float place = (vStrand.x * .5 + .5 + wave * .5) * strandsPerCard, cell = floor(place);
  float tone = cardNoise(cell), reach = .76 + .24 * cardNoise(cell + 9.);
  float offset = abs(fract(place) - .5) * 2., pixel = fwidth(place) * 2.;
  float thickness = mix(.96, .35, smoothstep(.6, 1., along / reach));
  float cover = clamp((thickness - offset) / max(pixel, .001) + .5, 0., 1.);
  cover = mix(cover, thickness, smoothstep(.8, 2.2, pixel));
  return vec2(cover * step(along, reach) * step(abs(vStrand.x), 1.), tone);
}

vec3 strandTone(float tone) {
  float along = vStrand.y;
  vec3 color = cardNoise(floor(tone * 64.) + 31.) < greyShare ? greyColor : hairColor;
  return color * mix(.75, 1.45, mix(vStrand.z, tone, .5)) * mix(.55, 1.2, smoothstep(0., .6, along));
}

void strandLight(vec3 towards, vec3 color, vec3 tone, inout vec3 total) {
  vec3 root = normalize(vNormal), eye = normalize(vViewPosition), strandAxis = normalize(vAlong);
  float reach = smoothstep(-.35, .7, dot(root, towards));
  float tilt = dot(strandAxis, towards);
  vec3 halfway = normalize(towards + eye);
  float white = pow(max(0., 1. - pow(dot(normalize(strandAxis - root * .1), halfway), 2.)), 45.);
  float tinted = pow(max(0., 1. - pow(dot(normalize(strandAxis + root * .12), halfway), 2.)), 11.);
  total += color * reach * (tone * sqrt(max(0., 1. - tilt * tilt)) * .34 + white * .03 + tinted * tone * .5);
}
`;

const standLights = LIGHT.standLights.map(({ towards, color }) =>
  `strandLight(normalize((viewMatrix * vec4(${vector(towards)}, 0.)).xyz), ${vector(color)}, tone, hairLight);`).join('\n');

const shade = /* glsl */`
vec2 drawn = drawnStrand();
if (drawn.x < .04) discard;
vec3 tone = strandTone(drawn.y);
vec3 hairLight = tone * (.55 + .45 * normalize(vNormal).y) * ${LIGHT.hairSky.toFixed(3)};
#if NUM_DIR_LIGHTS > 0
strandLight(directionalLights[0].direction, directionalLights[0].color * ${LIGHT.hairSun.toFixed(3)}, tone, hairLight);
#endif
${standLights}
outgoingLight = filmic(hairLight);
diffuseColor.a = drawn.x;
#include <opaque_fragment>`;

export function lightHair(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + declare)
    .replace('#include <project_vertex>', project);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>' + filmicTone + strandDrawing)
    .replace('#include <opaque_fragment>', shade);
}
