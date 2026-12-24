// What lies behind a close shot: stands, boards and sky are drawn into a small picture, blurred by how far they lie
// behind the player in focus, and laid under the scene. The wide cameras keep the sharp stands.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { backdrop: settings, advertisingBoards: boards } = SIM_VIEW_DATA;
const surroundings = settings.layer;
const nearEdge = settings.nearTouchline;

const lensVertex = /* glsl */`
uniform mat4 unproject; uniform vec3 eye;
varying vec2 vPlace; varying vec3 vRay;
void main() {
  vPlace = uv;
  vec4 far = unproject * vec4(position.xy, 1., 1.);
  vRay = far.xyz / far.w - eye;
  gl_Position = vec4(position.xy, 1., 1.);
}`;

// A thin lens focused on the player: the blur grows with the gap between his distance and what the ray meets.
const lensFragment = /* glsl */`
uniform sampler2D picture; uniform vec3 eye, dim; uniform vec2 texel; uniform float focus, aperture;
varying vec2 vPlace; varying vec3 vRay;
float reach(float gap, float slope) { float along = gap / slope; return along > 0. ? along : 1e4; }
float surroundingDistance(vec3 ray) {
  float side = reach(sign(ray.x) * ${boards.goalLine.toFixed(2)} - eye.x, ray.x);
  float touchline = reach((ray.z < 0. ? ${boards.farTouchline.toFixed(2)} : ${nearEdge.toFixed(2)}) - eye.z, ray.z);
  return min(min(side, touchline), reach(-eye.y, ray.y));
}
void main() {
  float radius = clamp(aperture * (1. / focus - 1. / surroundingDistance(normalize(vRay))), 0., ${settings.maximumBlur.toFixed(1)});
  vec2 arm = vec2(1., 0.); vec3 sum = vec3(0.);
  float level = log2(max(1., radius * ${(2 / Math.sqrt(settings.taps)).toFixed(4)}));
  for (int tap = 0; tap < ${settings.taps}; tap++) {
    arm = mat2(-.737369, .675490, -.675490, -.737369) * arm;
    vec3 color = textureLod(picture, vPlace + arm * sqrt((float(tap) + .5) / ${settings.taps.toFixed(1)}) * radius * texel, level).rgb;
    sum += color * color;
  }
  gl_FragColor = vec4(sqrt(sum / ${settings.taps.toFixed(1)}) * mix(vec3(1.), dim, clamp(radius / ${settings.dimmedAt.toFixed(1)}, 0., 1.)), 1.);
}`;

// Same colours as the canvas, so the materials keep the programs they are already compiled to.
function smallPicture(options) {
  const target = new THREE.WebGLRenderTarget(1, 1, { internalFormat: 'RGBA8', colorSpace: THREE.SRGBColorSpace, ...options });
  target.isXRRenderTarget = true;
  return target;
}

function backgroundSheet(texture) {
  const material = new THREE.ShaderMaterial({ depthWrite: false, uniforms: { blurred: { value: texture } },
    vertexShader: 'varying vec2 vPlace; void main() { vPlace = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: 'uniform sampler2D blurred; varying vec2 vPlace; void main() { gl_FragColor = vec4(texture2D(blurred, vPlace).rgb, 1.); }' });
  material.userData.outlineParameters = { visible: false };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  Object.assign(sheet, { frustumCulled: false, renderOrder: 10, visible: false });
  return sheet;
}

const overPitch = ({ x, z }) => Math.abs(x) < boards.goalLine && z > boards.farTouchline && z < nearEdge;

function boardDistance({ x, z }, look) {
  const across = look.x - x, along = look.z - z, length = Math.hypot(across, along);
  const side = (Math.sign(across) * boards.goalLine - x) / across, touchline = ((along < 0 ? boards.farTouchline : nearEdge) - z) / along;
  return Math.min(...[side, touchline].filter(steps => steps > 0)) * length;
}

// Blur in the middle of the small picture, in its pixels; none when the camera shows the stands themselves.
export function backdropBlur({ position }, look, height) {
  if (!overPitch(look)) return 0;
  const gap = 1 / position.distanceTo(look) - 1 / boardDistance(position, look);
  return Math.max(0, gap * settings.aperture * height);
}

function createLens(picture) {
  const { Vector2, Vector3, Matrix4, ShaderMaterial } = THREE;
  const uniforms = { picture: { value: picture.texture }, texel: { value: new Vector2() }, dim: { value: new Vector3(...settings.dim) },
    unproject: { value: new Matrix4() }, eye: { value: new Vector3() }, focus: { value: 1 }, aperture: { value: 0 } };
  const quad = new FullScreenQuad(new ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: lensVertex, fragmentShader: lensFragment }));
  return {
    aim(camera, look) {
      camera.updateMatrixWorld();
      uniforms.unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
      uniforms.focus.value = uniforms.eye.value.distanceTo(look);
      uniforms.aperture.value = settings.aperture * picture.height;
      uniforms.texel.value.set(1 / picture.width, 1 / picture.height);
    },
    draw: renderer => quad.render(renderer),
  };
}

function createSoftPicture({ scene, renderer }) {
  const picture = smallPicture({ samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const blurred = smallPicture({ depthBuffer: false }), lens = createLens(picture);
  return {
    texture: blurred.texture,
    fit() {
      const { width, height } = renderer.domElement, size = [width, height].map(length => Math.round(length * settings.scale));
      picture.setSize(...size);
      blurred.setSize(...size);
      return picture.height;
    },
    paint(camera, look) {
      const { layers } = camera, { mask } = layers;
      layers.set(surroundings);
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(picture);
      renderer.render(scene, camera);
      lens.aim(camera, look);
      renderer.setRenderTarget(blurred);
      lens.draw(renderer);
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = true;
      layers.mask = mask;
    },
  };
}

// turf: the pitch, which has to stop at the boards while they are only painted behind it.
export function createBackdrop(stage, turf) {
  const picture = createSoftPicture(stage), sheet = backgroundSheet(picture.texture);
  stage.scene.add(sheet);
  return {
    update(camera, look) {
      const blur = backdropBlur(camera, look, picture.fit()), soft = blur > (sheet.visible ? settings.leaveBelow : settings.enterAbove);
      sheet.visible = false;
      turf.endAtBoards(false);
      if (soft) picture.paint(camera, look);
      sheet.visible = soft;
      turf.endAtBoards(soft);
      camera.layers[soft ? 'disable' : 'enable'](surroundings);
    },
  };
}
