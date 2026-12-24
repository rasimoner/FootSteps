// What the footballers' skin and kits reflect: open sky, bright stand lights, dark stands and the pitch below.
// three.js filters this small panorama into its roughness levels once per renderer.
import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, LinearSRGBColorSpace, MathUtils, RGBAFormat } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { footballerLight: LIGHT } = SIM_VIEW_DATA;
const width = 128, height = 64;
const { smoothstep, lerp } = MathUtils;

function background(elevation) {
  const { sky, horizon, stands, pitch } = LIGHT.panorama;
  const above = smoothstep(elevation, .12, .9), open = smoothstep(elevation, .1, .22), ground = 1 - smoothstep(elevation, -.1, -.03);
  return sky.map((value, channel) => lerp(lerp(stands[channel], lerp(horizon[channel], value, above), open), pitch[channel], ground));
}

function lampLight(direction, lamp) {
  const angle = Math.acos(MathUtils.clamp(direction[0] * lamp.towards[0] + direction[1] * lamp.towards[1] + direction[2] * lamp.towards[2], -1, 1));
  return (1 - smoothstep(angle, lamp.size * .75, lamp.size * 1.25)) * lamp.power;
}

function radiance(direction) {
  const color = background(direction[1]);
  for (const lamp of LIGHT.panorama.lamps) {
    const light = lampLight(direction, lamp);
    lamp.color.forEach((value, channel) => { color[channel] += value * light; });
  }
  return color;
}

let panorama;
export function stadiumReflections() {
  if (panorama) return panorama;
  const texels = new Uint16Array(width * height * 4);
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    const elevation = ((row + .5) / height - .5) * Math.PI, turn = ((column + .5) / width - .5) * 2 * Math.PI;
    const direction = [Math.cos(elevation) * Math.cos(turn), Math.sin(elevation), Math.cos(elevation) * Math.sin(turn)];
    texels.set([...radiance(direction), 1].map(DataUtils.toHalfFloat), (row * width + column) * 4);
  }
  panorama = new DataTexture(texels, width, height, RGBAFormat, HalfFloatType);
  Object.assign(panorama, { mapping: EquirectangularReflectionMapping, minFilter: LinearFilter, magFilter: LinearFilter, colorSpace: LinearSRGBColorSpace });
  panorama.needsUpdate = true;
  return panorama;
}
