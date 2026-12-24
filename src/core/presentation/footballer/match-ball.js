// The match ball of the close shots: twelve panels with a rounded three-cornered print, stitched seams and a
// light grain, drawn per pixel so it stays sharp at every distance.
import { MeshStandardMaterial, SphereGeometry } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { shaderTools } from './kit-shader.js';
import { lightSurface } from './surface-lighting.js';
import { stadiumReflections } from './stadium-light.js';

const { footballerLight: LIGHT, footballer: MODEL } = SIM_VIEW_DATA;
const golden = (1 + Math.sqrt(5)) / 2, reach = Math.hypot(1, golden);
const signs = [-1, 1];
const panels = signs.flatMap(first => signs.flatMap(second => {
  const short = first / reach, long = second * golden / reach;
  return [[0, short, long], [short, long, 0], [long, 0, short]];
}));
const vector = values => `vec3(${values.map(value => value.toFixed(5)).join(', ')})`;
const rgb = hex => vector([1, 3, 5].map(start => (parseInt(hex.slice(start, start + 2), 16) / 255) ** 2.2));

const vertex = { declare: '\nvarying vec3 vBall;', assign: '\nvBall = normalize(position);' };

const declarations = shaderTools + /* glsl */`
varying vec3 vBall;
float surfaceRoughness, skinAmount, relief, shine;
void nearestPanel(vec3 point, vec3 panel, inout vec3 centre, inout vec2 best) {
  float closeness = dot(point, panel);
  if (closeness > best.x) { best = vec2(closeness, best.x); centre = panel; }
  else best.y = max(best.y, closeness);
}
`;

const { white, print, accent } = MODEL.ball;
const color = /* glsl */`
vec4 surfaceTexel = vec4(.5, .5, 1., 1.);
float openness = 1.;
skinAmount = 0.; shine = 1.;
vec3 ball = normalize(vBall), centre = vec3(0., 1., 0.);
vec2 best = vec2(-2.);
${panels.map(panel => `nearestPanel(ball, ${vector(panel)}, centre, best);`).join('\n')}
vec3 across = normalize(ball - centre * dot(ball, centre) + 1e-6), right = normalize(cross(centre, vec3(.31, .77, .55))), ahead = cross(centre, right);
float turn = atan(dot(across, ahead), dot(across, right)), angle = acos(clamp(best.x, -1., 1.));
float outline = angle - (.31 + .05 * cos(turn * 3.));
float seam = smoothstep(.022, .0, best.x - best.y), rim = line(outline, .008);
vec3 paint = mix(${rgb(white)}, ${rgb(print)}, edge(-outline));
paint = mix(paint, ${rgb(accent)}, line(outline - .045, .012) * .9);
diffuseColor.rgb = paint * (1. - .45 * max(seam, rim * .5)) * (.94 + .08 * valueNoise(ball * 9.));
surfaceRoughness = .34 + .2 * seam;
relief = -.018 * (seam + .5 * rim) * smoothstep(.05, .01, fwidth(best.x));
`;

export function matchBallGeometry(radius) { return new SphereGeometry(radius, 48, 32); }

export function createMatchBallMaterial() {
  const material = new MeshStandardMaterial({ envMap: stadiumReflections(), envMapIntensity: LIGHT.reflection });
  material.onBeforeCompile = shader => {
    shader.uniforms.skinDarkness = { value: 0 };
    lightSurface(shader, { vertex, declarations, color, flat: true });
  };
  material.customProgramCacheKey = () => 'footballer-ball';
  material.userData.outlineParameters = { visible: false };
  return material;
}
