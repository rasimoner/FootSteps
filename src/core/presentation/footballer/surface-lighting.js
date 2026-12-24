// Lighting shared by kits and faces: folds from the atlas, light that bleeds through skin, stand lights as rims.
import { ShaderChunk } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { footballerLight: LIGHT } = SIM_VIEW_DATA;
const vector = values => `vec3(${values.map(value => Number(value).toFixed(4)).join(', ')})`;

const directLight = ShaderChunk.lights_physical_pars_fragment
  .replace(/float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s*vec3 irradiance = dotNL \* directLight\.color;/, `
	float facing = dot(geometryNormal, directLight.direction), dotNL = saturate(facing);
	vec3 irradiance = dotNL * directLight.color * lightShare;
	vec3 bleed = mix(vec3(.3, .2, .16), vec3(.18, .11, .08), skinDarkness) * skinAmount;
	vec3 softened = pow(saturate((vec3(facing) + bleed) / (1. + bleed)), vec3(1. + .12 * skinAmount)) * directLight.color * lightShare;`)
  .replace('reflectedLight.directDiffuse += irradiance *', 'reflectedLight.directDiffuse += softened *');

const standLights = LIGHT.standLights.map(({ towards, color }) => /* glsl */`
{
  IncidentLight standLight;
  standLight.visible = true;
  standLight.direction = normalize((viewMatrix * vec4(${vector(towards)}, 0.)).xyz);
  standLight.color = ${vector(color)};
  RE_Direct(standLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
}`).join('');

// Light that wandered through skin comes out warm, whatever the grass below reflects.
const ambient = /* glsl */`
irradiance *= ${LIGHT.skyShare.toFixed(3)};
irradiance = mix(irradiance, dot(irradiance, vec3(.3, .5, .2)) * ${vector(LIGHT.skinWarmth)}, .7 * skinAmount);
lightShare = 1.;`;

const occlusion = /* glsl */`
float ambientAccess = mix(.14, 1., smoothstep(0., 1., openness)) * (gl_FrontFacing ? 1. : .35);
reflectedLight.indirectDiffuse *= mix(vec3(ambientAccess), vec3(pow(ambientAccess, .7), ambientAccess, ambientAccess), skinAmount * .6);
reflectedLight.indirectSpecular *= ambientAccess * ambientAccess;
reflectedLight.directDiffuse *= gl_FrontFacing ? mix(.6, 1., smoothstep(0., .5, openness)) : .3;
reflectedLight.directSpecular *= smoothstep(.02, .3, openness);
`;

// The match picture has no tone mapping; the footballers bring the filmic curve (ACES, as in three.js) themselves.
// Half of it works on brightness alone, so club colours and skin keep their hue in the sun.
const filmicFunction = /* glsl */`
vec3 filmicCurve(vec3 color) {
  const mat3 enter = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
  const mat3 leave = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  vec3 v = enter * color;
  v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081);
  return leave * v;
}
vec3 filmic(vec3 color) {
  color *= ${(LIGHT.exposure / .6).toFixed(4)};
  float brightness = max(dot(color, vec3(.2126, .7152, .0722)), 1e-4);
  vec3 keptHue = color * filmicCurve(vec3(brightness)).g / brightness;
  return clamp(mix(filmicCurve(color), keptHue, ${LIGHT.keepHue.toFixed(3)}), 0., 1.);
}
`;

const foldNormal = /* glsl */`
vec3 foldTilt = vec3(surfaceTexel.xy * 2. - 1., 0.);
foldTilt.xy *= normalScale;
foldTilt.z = sqrt(max(1. - dot(foldTilt.xy, foldTilt.xy), .04));
normal = normalize(tbn * foldTilt);
`;

const raisedNormal = /* glsl */`
normal = raiseRelief(-vViewPosition, normal, relief * reliefMetres * faceDirection);
`;

export const filmicTone = filmicFunction;

const reliefFunction = /* glsl */`
const float reliefMetres = .1;
vec3 raiseRelief(vec3 position, vec3 normal, float height) {
  vec3 alongX = dFdx(position), alongY = dFdy(position), first = cross(alongY, normal), second = cross(normal, alongX);
  float determinant = dot(alongX, first);
  vec3 slope = sign(determinant) * (dFdx(height) * first + dFdy(height) * second);
  return normalize(abs(determinant) * normal - slope);
}
`;

// flat: a surface without a fold picture, such as the ball.
export function lightSurface(shader, { vertex, declarations, color, flat = false }) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + vertex.declare)
    .replace('#include <begin_vertex>', '#include <begin_vertex>' + vertex.assign);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float skinDarkness;\nfloat lightShare = ' + LIGHT.sunShare.toFixed(3) + ';' + declarations + reliefFunction + filmicFunction)
    .replace('#include <color_fragment>', color)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surfaceRoughness;')
    .replace('#include <normal_fragment_maps>', (flat ? '' : foldNormal) + raisedNormal)
    .replace('#include <lights_physical_pars_fragment>', directLight)
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= shine;\nmaterial.specularF90 *= shine;')
    .replace('#include <lights_fragment_maps>', ambient + standLights + '\n#include <lights_fragment_maps>')
    .replace('#include <aomap_fragment>', occlusion)
    .replace('#include <opaque_fragment>', 'outgoingLight = filmic(outgoingLight);\n#include <opaque_fragment>');
}
