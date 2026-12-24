// Per pixel kit: design, trims, stitching, socks and boots are computed from each point's place on the tailored kit
// (decimetres from the eyes, arms relaxed), so their edges stay sharp at every distance.
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { footballer: MODEL } = SIM_VIEW_DATA;
const { decimetres, bottom, shortsNumber } = MODEL.lettering;
const decimal = value => value.toFixed(4);

export const shaderTools = /* glsl */`
float hashCell(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float valueNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hashCell(i), hashCell(i + vec3(1, 0, 0)), f.x), mix(hashCell(i + vec3(0, 1, 0)), hashCell(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hashCell(i + vec3(0, 0, 1)), hashCell(i + vec3(1, 0, 1)), f.x), mix(hashCell(i + vec3(0, 1, 1)), hashCell(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float edge(float inside) { return clamp(inside / max(fwidth(inside), 1e-5) + .5, 0., 1.); }
float line(float offset, float halfWidth) {
  float pixel = max(fwidth(offset), 1e-5);
  return clamp((halfWidth - abs(offset)) / pixel + .5, 0., 1.) * min(1., halfWidth * 2. / pixel);
}
`;

export const kitVertex = {
  declare: /* glsl */`
attribute vec3 pattern; attribute vec2 fields; attribute float part;
uniform float keeper;
varying vec3 vPattern; varying vec2 vFields; flat varying float vPart;`,
  assign: /* glsl */`
vPattern = pattern; vFields = fields; vPart = part;
transformed += normal * keeper * (1. - step(.5, part)) * mix(.0055, .0085, smoothstep(.9, 1.02, fields.y));`,
};

const kitUniforms = /* glsl */`
varying vec3 vPattern; varying vec2 vFields; flat varying float vPart;
uniform vec3 shirtColor, secondColor, trimColor, shortsColor, shortsTrimColor, sockColor, sockTrimColor, bootColor, bootTrimColor, soleColor, skinColor;
uniform vec3 gloveColor; uniform float keeper; uniform int shirtDesign; uniform sampler2D lettering;
float surfaceRoughness, skinAmount, weaveAmount, relief, shine;
`;

const shirt = /* glsl */`
float designMask(float across, float sleeve) {
  if (shirtDesign == 1) return edge(cos(vPattern.x * 6.2832)) * (1. - sleeve);
  if (shirtDesign == 2) return edge(vPattern.x);
  if (shirtDesign == 3) return edge(across + (vPattern.y + 2.) * .22 - 1.635);
  if (shirtDesign == 4) return edge(.55 - abs(vPattern.y + 3.55)) * (1. - sleeve);
  if (shirtDesign == 5) return edge(.51 - abs(vPattern.x * (vPattern.z > -1.1 ? 1. : -1.) * .8 + vPattern.y + 4.1) * .78) * (1. - sleeve);
  if (shirtDesign == 6) return edge(cos((vPattern.y + 2.35) * 5.4)) * (1. - sleeve);
  return 0.;
}
// Explicit gradients: the chest and back halves meet at the side seams, where the coordinates jump.
vec4 letteringAt(vec2 place, vec2 perDecimetre) {
  vec2 stepX = dFdx(vPattern.xy) * perDecimetre, stepY = dFdy(vPattern.xy) * perDecimetre;
  vec4 ink = textureGrad(lettering, place, stepX, stepY);
  float texels = max(length(stepX), length(stepY)) * float(textureSize(lettering, 0).x);
  // Enlarged letters get a sharp edge back; reduced ones keep the filtered coverage.
  return vec4(ink.rgb / max(ink.a, .004), mix(edge(ink.a - .5), ink.a, smoothstep(.75, 1.6, texels)));
}
float insideUnit(vec2 place) { return step(0., min(place.x, place.y)) * step(max(place.x, place.y), 1.); }
// The chest reads the left half of the lettering, the back the right half (lettering.js).
vec4 shirtInk(float sleeve) {
  float front = step(-1.1, vPattern.z);
  vec2 place = vec2((front * 2. - 1.) * vPattern.x + ${decimal(decimetres / 2)}, vPattern.y - ${decimal(bottom)}) / ${decimal(decimetres)};
  float shortsCorner = front * step(place.x, ${decimal(shortsNumber.width + .02)}) * step(place.y, ${decimal(shortsNumber.height + .01)});
  vec4 ink = letteringAt(clamp(vec2((place.x + 1. - front) * .5, place.y), 0., 1.), vec2(${decimal(.5 / decimetres)}, ${decimal(1 / decimetres)}));
  ink.a *= insideUnit(place) * step(sleeve, .5) * (1. - shortsCorner);
  return ink;
}
vec3 shirtSurface() {
  float hem = vFields.x, sleeve = smoothstep(.4, .6, vFields.y), across = abs(vPattern.x);
  float neckline = mix(-1.42, mix(-1.84, -1.46, smoothstep(0., .66, across)), smoothstep(-.8, -.3, vPattern.z));
  float collar = neckline - vPattern.y, body = 1. - step(.5, sleeve);
  vec3 color = mix(shirtColor, secondColor, designMask(across, sleeve));
  float collarBand = edge(.131 - collar) * body;
  color = mix(color, trimColor, max(collarBand, edge(.147 - hem) * sleeve));
  vec4 ink = shirtInk(sleeve);
  color = mix(color, ink.rgb, ink.a);
  float seam = line(hem - .13, .005) + line(hem - .1, .005) + line(collar - .15, .005) * body;
  float sideSeam = line(vPattern.z + 1.12 + .05 * sin(vPattern.y * 2.), .007) * (1. - sleeve) * step(1.2, across) * step(vPattern.y, -3.2);
  float stitch = clamp(seam + sideSeam, 0., 1.);
  surfaceRoughness = .74 - .2 * ink.a;
  weaveAmount = 1. - ink.a;
  relief = -.006 * stitch + .004 * ink.a + .004 * collarBand;
  // A little below the dye's own brightness, so bright shirts still show the light in their folds.
  return color * .92 * (1. - .3 * stitch);
}
`;

const shorts = /* glsl */`
vec3 shortsSurface() {
  float hem = vFields.x;
  float panel = edge(.165 - abs(vPattern.z + 1.25 - .05 * (vPattern.y + 7.))) * step(1., abs(vPattern.x));
  vec3 color = mix(shortsColor, shortsTrimColor, panel);
  vec2 place = vPattern.xy - vec2(${decimal(shortsNumber.across)}, ${decimal(shortsNumber.up)});
  const vec2 perDecimetre = vec2(${decimal(shortsNumber.width / 2)}, ${decimal(shortsNumber.height)});
  vec4 ink = letteringAt(clamp(place, 0., 1.) * perDecimetre, perDecimetre);
  color = mix(color, ink.rgb, ink.a * insideUnit(place) * step(-1., vPattern.z));
  float stitch = clamp(line(hem - .16, .005) + line(hem - .13, .005), 0., 1.);
  surfaceRoughness = .68;
  weaveAmount = .8;
  relief = -.006 * stitch;
  return color * (1. - .3 * stitch);
}
`;

const sock = /* glsl */`
vec3 sockSurface() {
  float down = vFields.x * 4.45;
  float stripes = line(down - .62, .09) + line(down - .92, .09) + edge(.1 - down);
  vec3 color = mix(sockColor, sockTrimColor, clamp(stripes, 0., 1.));
  float turn = atan(vPattern.z + 1.15, abs(vPattern.x) - 1.75) * 88.;
  float ribs = sin(turn) * smoothstep(2.2, .7, fwidth(turn));
  surfaceRoughness = .88;
  weaveAmount = .5;
  relief = .004 * ribs;
  return color * (.96 + .06 * ribs);
}
`;

const boot = /* glsl */`
vec3 bootSurface(float laces) {
  float along = vPattern.x, height = vPattern.z, top = min(vPattern.y, 1. - vPattern.y);
  float sole = edge(.05 - height);
  float gridA = (along * 30. + top * 46.), gridB = (along * 30. - top * 46.);
  float grip = sin(gridA) * sin(gridB) * smoothstep(.42, .62, along) * smoothstep(1.6, .5, fwidth(gridA));
  vec3 color = bootColor * (1. - .28 * smoothstep(.1, .3, grip));
  float sweep = line(top - .2 - .16 * sin(along * 4.2 + .4), .022 * smoothstep(.95, .3, along)) * smoothstep(.1, .2, along) * smoothstep(.86, .7, along);
  color = mix(color, bootTrimColor, sweep);
  float seam = line(top - .028, .003) * step(along, .45) + line(along - .3 - .12 * top, .003) * step(.05, top);
  color *= 1. - .35 * clamp(seam, 0., 1.);
  color = mix(color, bootTrimColor, edge(.018 - top) * step(along, .42));
  color = mix(color, mix(bootTrimColor, vec3(.86), .45), laces);
  color = mix(color, soleColor, sole);
  surfaceRoughness = mix(mix(.3, .52, sole), .8, laces);
  weaveAmount = 0.;
  relief = .0035 * grip * (1. - sole) - .006 * seam + .010 * sole;
  return gl_FrontFacing ? color : vec3(.03);
}
`;

const skin = /* glsl */`
vec3 skinSurface(float open) {
  float broad = valueNoise(vPattern * 3.) * .6 + valueNoise(vPattern * 11.) * .4;
  vec3 color = skinColor * mix(.87, 1.09, broad);
  color *= mix(vec3(.62, .46, .42), vec3(1.), smoothstep(.1, .95, open));
  surfaceRoughness = .55;
  weaveAmount = 0.;
  skinAmount = 1.;
  relief = 0.;
  return color;
}
`;

// A keeper's arm is a long sleeve down to the wrist and a padded glove from there.
const keeperArm = /* glsl */`
vec3 keeperArmSurface() {
  float glove = edge(vFields.y - .9), strap = line(vFields.y - .955, .035);
  float creases = sin(vFields.y * 46. + 2.2 * sin(vPattern.z * 5.) + vPattern.x * 3.) * smoothstep(.34, .0, abs(vFields.y - .06));
  float ribs = sin(vFields.y * 60. + 1.3) * smoothstep(1.02, 1.12, vFields.y);
  surfaceRoughness = mix(.74, .62, glove);
  weaveAmount = 1. - glove;
  relief = mix(.05 * creases, .010 * ribs, glove);
  vec3 sleeve = mix(shirtColor, trimColor, line(vFields.y - .87, .025));
  return mix(sleeve, mix(gloveColor, trimColor, strap), glove);
}
`;

export const kitDeclarations = shaderTools + kitUniforms + shirt + shorts + sock + boot + skin + keeperArm;

export const kitColor = /* glsl */`
vec4 surfaceTexel = texture2D(normalMap, vNormalMapUv);
float openness = surfaceTexel.b;
shine = 1.; skinAmount = 0.; relief = 0.; weaveAmount = 0.; surfaceRoughness = .7;
int kitPart = int(vPart + .5);
if (kitPart == 1) diffuseColor.rgb = shirtSurface();
else if (kitPart == 2) diffuseColor.rgb = shortsSurface();
else if (kitPart == 3) diffuseColor.rgb = sockSurface();
else if (kitPart == 4) { diffuseColor.rgb = bootSurface(1. - openness); openness = 1.; }
else if (kitPart == 5) diffuseColor.rgb = mix(bootTrimColor * .6, vec3(.05), .4);
else if (kitPart == 0 && keeper > .5) diffuseColor.rgb = keeperArmSurface();
else diffuseColor.rgb = skinSurface(openness);
float weavePhase = vPattern.y * 118.;
float weave = sin(vPattern.x * 118. + vPattern.z * 118.) * sin(weavePhase) * smoothstep(1.5, .45, fwidth(weavePhase)) * weaveAmount;
diffuseColor.rgb *= 1. + .07 * weave;
relief += weave * .0012;
`;
