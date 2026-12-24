// Paints a face's two pictures from the shared layers: its colours, with where hair grows in the alpha, and its relief
// with how open each point is to the sky. Colours are mixed as the layers were drawn: skin in linear light, hairs in
// display light.
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { face: PAINT } = SIM_VIEW_DATA.footballer, { eyeTile, lashPatch } = PAINT;
const numbers = values => values.map(value => value.toFixed(5)).join(', ');

export const paintVertex = /* glsl */`
out vec2 place;
void main() { place = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

const tools = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
in vec2 place;
uniform sampler2D skinSheet, hairSheet, beardSheet, browSheet, eyeSheet;
uniform ivec4 hairBox, beardBox, browBox;
uniform float bare, folds, beardStrength, browStrength;
uniform int browShape;
uniform bool bearded;
out vec4 painted;
const vec4 eyeTile = vec4(${numbers(eyeTile)}), lashPatch = vec4(${numbers(lashPatch)});

// the tiles of a sheet run from left to right and from top to bottom
float tileOf(sampler2D sheet, ivec4 box, ivec2 grid, int index, ivec2 shift) {
  ivec2 texel = clamp(ivec2(gl_FragCoord.xy) + shift - box.xy, ivec2(0), box.zw - 1);
  return texelFetch(sheet, texel + ivec2(index % grid.x, grid.y - 1 - index / grid.x) * box.zw, 0).r;
}
bool inside(ivec4 box) {
  ivec2 texel = ivec2(gl_FragCoord.xy) - box.xy;
  return texel.x >= 0 && texel.y >= 0 && texel.x < box.z && texel.y < box.w;
}
ivec2 hairShift = ivec2(0);
float skinAt(int index, ivec2 shift) { return tileOf(skinSheet, ivec4(0, 0, textureSize(skinSheet, 0) / 4), ivec2(4), index, shift); }
float skinOf(int index) { return skinAt(index, ivec2(0)); }
float hairOf(int index) { return tileOf(hairSheet, hairBox, ivec2(3, 2), index, hairShift); }
float beardOf(int index) { return tileOf(beardSheet, beardBox, ivec2(3, 2), index, ivec2(0)); }
float browOf(int index) { return tileOf(browSheet, browBox, ivec2(5), index + browShape * 5, ivec2(0)); }
bool within(vec4 tile) { return all(greaterThanEqual(place, tile.xy)) && all(lessThan(place, tile.zw)); }
float grain(vec2 cell) { return fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453); }

// The hairline goes back with the years: the hair is drawn as if it had been pulled back over the scalp, down to where
// it never leaves. Tile 11 says how far back every point lies: 0 on a boy's hairline, 1 where hair always stays.
float heightAt(ivec2 shift) { return skinAt(11, shift) * 1.5 - .25; }
void pullHairBack() {
  float height = heightAt(ivec2(0)), wanted = (height - bare) / (1. - bare);
  if (bare <= 0. || height >= 1.) return;
  vec2 shift = vec2(0.);
  for (int turn = 0; turn < 4; turn++) {
    ivec2 at = ivec2(round(shift));
    vec2 rise = vec2(heightAt(at + ivec2(2, 0)) - heightAt(at - ivec2(2, 0)), heightAt(at + ivec2(0, 2)) - heightAt(at - ivec2(0, 2))) / 4.;
    shift += clamp(rise / max(dot(rise, rise), 1e-4) * (wanted - heightAt(at)), -24., 24.);
  }
  hairShift = ivec2(round(shift));
}
`;

const colorMain = /* glsl */`
uniform vec3 skinTone, rootColor, hairInk, greyInk, beardInk, browInk;
uniform float flush, freckles, beardShadow, stubble, darkness, greyShare;
uniform int eyeColor;
uniform vec3 spots[${PAINT.spots}];

vec3 skinColor() {
  vec3 color = skinTone * skinOf(0) * 1.5;
  color *= mix(vec3(1.), vec3(1.1, .74, .68), clamp(skinOf(1) * 1.6 * flush, 0., 1.));
  color *= mix(vec3(1.), vec3(.86, .75, .78), clamp(skinOf(2) * (.35 + max(folds, 0.) * .9) + skinOf(3) * .22, 0., .9));
  color *= mix(vec3(1.), vec3(.66, .45, .33), skinOf(4) * freckles * .7);
  for (int spot = 0; spot < ${PAINT.spots}; spot++) {
    color *= mix(vec3(1.), vec3(.35, .22, .18), .6 * smoothstep(spots[spot].z, spots[spot].z * .4, length(place - spots[spot].xy)));
  }
  float lips = skinOf(5) * .86;
  color = color * (1. - lips) + skinTone * vec3(.88, .55, .56) * skinOf(6) * 1.2 * .86;
  color *= mix(vec3(1.), vec3(.72, .76, .82), skinOf(8) * beardShadow);
  float roots = bearded ? (inside(beardBox) ? beardOf(2) : 0.) : skinOf(9);
  color = mix(color, rootColor * .84, roots * stubble);
  if (inside(browBox)) color = mix(color, rootColor * .91, browOf(2) * browStrength * .55);
  return color * mix(vec3(.5, .34, .3) + .1 * darkness, vec3(1.), smoothstep(.12, 1., skinOf(7)));
}

vec3 grown(vec3 shown, vec3 ink, vec2 layer, float strength) {
  return shown * (1. - (1. - layer.x) * strength) + ink * layer.y * 1.5 * strength;
}

vec3 toLight(vec3 shown) { return mix(shown / 12.92, pow((shown + .055) / 1.055, vec3(2.4)), step(.04045, shown)); }

void main() {
  if (within(lashPatch)) { painted = vec4(.006, .0045, .004, 1.); return; }
  if (within(eyeTile)) {
    vec2 spot = ((place - eyeTile.xy) / (eyeTile.zw - eyeTile.xy) - .5) * .954 + .5;
    painted = vec4(toLight(texture(eyeSheet, vec2((float(eyeColor) + spot.x) / ${PAINT.eyeColors}., spot.y)).rgb), 1.);
    return;
  }
  vec3 shown = pow(clamp(skinColor(), 0., 1.), vec3(1. / 2.2));
  float hairy = 0.;
  if (bearded && inside(beardBox)) shown = grown(shown, beardInk, vec2(beardOf(0), beardOf(1)), beardStrength);
  if (inside(browBox)) shown = grown(shown, browInk, vec2(browOf(0), browOf(1)), browStrength);
  if (inside(hairBox)) {
    pullHairBack();
    float greyed = clamp(greyShare * (.45 + 1.1 * grain(floor(gl_FragCoord.xy / vec2(2., 3.)) + 7.)), 0., 1.);
    shown = grown(shown, mix(hairInk, greyInk, greyed), vec2(hairOf(0), hairOf(1)), 1.);
    hairy = hairOf(2);
  }
  painted = vec4(toLight(clamp(shown, 0., 1.)), 1. - hairy * .498);
}`;

const reliefMain = /* glsl */`
vec2 slope(float x, float y) { return vec2(x, y) * 2. - 1.; }

void main() {
  if (within(eyeTile) || within(lashPatch)) { painted = vec4(.5, .5, 1., 1.); return; }
  bool scalp = inside(hairBox);
  if (scalp) pullHairBack();
  float hairy = scalp ? hairOf(2) : 0.;
  vec2 tilt = (slope(skinOf(12), skinOf(13)) + max(folds, 0.) * slope(skinOf(14), skinOf(15)) * ${PAINT.foldDepth.toFixed(2)}) * (1. - hairy);
  if (scalp) tilt += slope(hairOf(3), hairOf(4));
  if (bearded && inside(beardBox)) tilt += slope(beardOf(3), beardOf(4)) * beardStrength;
  if (inside(browBox)) tilt += slope(browOf(3), browOf(4)) * browStrength;
  painted = vec4(clamp(tilt, -1., 1.) * .5 + .5, mix(skinOf(7), scalp ? hairOf(5) : 1., hairy), 1.);
}`;

export const paintFragment = { color: tools + colorMain, relief: tools + reliefMain };
