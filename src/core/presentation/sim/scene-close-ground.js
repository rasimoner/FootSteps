// Ground for close shots: a blade pattern over the broadcast turf, standing blades round the players the camera
// looks at, and a soft contact shadow under every boot. Blade colours come from the turf picture itself.
import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { R } from '../../random.js';

const { closeGround: settings, backdrop, advertisingBoards: boards } = SIM_VIEW_DATA;
const { turf, tile, blades, bootShadow } = settings;
const decimal = value => value.toFixed(4);
const vector = values => `vec3(${values.map(decimal).join(', ')})`;

// A close camera sees deeper, less minty grass than the broadcast picture; painted lines stay white.
const closeGrass = /* glsl */`
uniform float closeness, standing; uniform vec2 focus;
float paintedLine(vec3 turf) { return smoothstep(.35, .75, min(turf.r, turf.b) / max(turf.g, .001)); }
vec3 closeTone(vec3 turf) { return turf * mix(vec3(1.), mix(${vector(settings.tone)}, vec3(.86), paintedLine(turf)), closeness); }
float grown(vec2 place, float reach) {
  bool open = abs(place.x) < ${decimal(boards.goalLine - .1)} && place.y > ${decimal(boards.farTouchline + .1)} && place.y < ${decimal(blades.nearEnd)};
  return open ? standing * (1. - smoothstep(.55, 1., distance(place, focus) / reach)) : 0.;
}`;

function strokeWrapped(paint, { x, y, turn, length }) {
  for (const shiftX of [0, -tile.size]) for (const shiftY of [0, -tile.size]) {
    paint.beginPath();
    paint.moveTo(x + shiftX, y + shiftY);
    paint.lineTo(x + shiftX + Math.cos(turn) * length, y + shiftY + Math.sin(turn) * length);
    paint.stroke();
  }
}

function bladeTile() {
  const canvas = document.createElement('canvas'), random = R(settings.seed);
  canvas.width = canvas.height = tile.size;
  const paint = canvas.getContext('2d');
  paint.fillStyle = `rgb(${Array(3).fill(Math.round(tile.mean * 235)).join()})`;
  paint.fillRect(0, 0, tile.size, tile.size);
  for (let stroke = 0; stroke < tile.strokes; stroke++) {
    const light = Math.round(tile.mean * 255 * (.55 + random() * .95));
    paint.strokeStyle = `rgba(${light},${light},${light},.62)`;
    paint.lineWidth = .8 + random() * 1.2;
    strokeWrapped(paint, { x: random() * tile.size, y: random() * tile.size, turn: random() * Math.PI * 2, length: 5 + random() * 11 });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// The turf reaches under the stands; behind a blurred backdrop it has to end at the boards. In metres on a half's plane.
const wholeTurf = [-1e3, -1e3, 1e3, 1e3];
const turfInsideBoards = [-turf.halfLength / 2, -backdrop.nearTouchline, boards.goalLine - turf.halfLength / 2, -boards.farTouchline];

// Far away the pattern filters to its mean, so the wide camera keeps the turf exactly as painted. Under standing
// blades it is their shaded floor.
function detailTurf(material, view) {
  const pattern = { value: bladeTile() }, kept = { value: new THREE.Vector4(...wholeTurf) };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, view, { bladePattern: pattern, kept });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 kept; varying vec2 vGround;')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(clamp(position.xy, kept.xy, kept.zw), 0.);
        vMapUv += (mapTransform * vec3((transformed.xy - position.xy) / vec2(${decimal(turf.halfLength)}, ${decimal(turf.width)}), 0.)).xy;
        vGround = (modelMatrix * vec4(transformed, 1.)).xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D bladePattern; varying vec2 vGround;${closeGrass}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (closeness > 0.) {
          float line = paintedLine(diffuseColor.rgb);
          float pattern = texture2D(bladePattern, vGround * ${decimal(tile.perMetre)}).g + texture2D(bladePattern, vGround.yx * ${decimal(tile.perMetre * .37)}).g;
          diffuseColor.rgb = closeTone(diffuseColor.rgb) * mix(1., pattern / ${decimal(tile.mean * 2)}, closeness);
          diffuseColor.rgb *= mix(1., mix(${decimal(blades.floor)}, .9, line), grown(vGround, ${decimal(blades.denseRadius)}));
        }`);
  };
  material.needsUpdate = true;
  return { endAtBoards: end => kept.value.set(...(end ? turfInsideBoards : wholeTurf)) };
}

// Every blade keeps its place on the pitch: a seat repeats over square cells and the copy nearest the focus stands.
// Three of four seats repeat in small cells, so grass is densest where the camera looks.
const bladeVertex = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
attribute vec2 blade; attribute vec4 seat;
uniform sampler2D turf;
varying vec3 vTone;
${closeGrass}
void main() {
  float reach = gl_InstanceID % 4 == 0 ? ${decimal(blades.radius)} : ${decimal(blades.denseRadius)}, cell = reach * 2.;
  vec2 home = seat.xy * cell, place = home + floor((focus - home) / cell + .5) * cell;
  float turn = seat.z * 6.2832, lean = seat.w * 2. - 1., tall = fract(seat.w * 7.3), shade = fract(seat.z * 5.7);
  float height = ${decimal(blades.height)} * (.5 + .7 * tall) * grown(place, reach);
  vec3 transformed = vec3(place.x, blade.y * height, place.y);
  transformed.xz += vec2(cos(turn), sin(turn)) * blade.x * ${decimal(blades.width)};
  transformed.xz += vec2(sin(turn), -cos(turn)) * lean * blade.y * blade.y * height * .9;
  vec2 mirrored = vec2((abs(place.x) + 19.) / 80., place.y / 80. + .5);
  vec3 ground = texture2D(turf, vec2(mirrored.x, 1. - mirrored.y)).rgb;
  float line = paintedLine(ground), growth = mix(${decimal(blades.root)}, ${decimal(blades.tip)}, blade.y);
  vTone = closeTone(ground) * mix(growth * (.7 + .6 * shade), .8 + .3 * blade.y, line);
  vTone *= mix(vec3(1.), vec3(1.7, 1.12, .8), step(.94, tall) * blade.y * (1. - line));
  vec4 worldPosition = vec4(transformed, 1.), mvPosition = viewMatrix * worldPosition;
  vec3 transformedNormal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
  #include <shadowmap_vertex>
  gl_Position = projectionMatrix * mvPosition;
}`;

const bladeFragment = /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec3 vTone;
void main() {
  gl_FragColor = vec4(vTone * mix(${decimal(1 - settings.shade.close)}, 1., getShadowMask()), 1.);
  #include <colorspace_fragment>
}`;

function bladeGeometry() {
  const geometry = new THREE.InstancedBufferGeometry(), random = R(settings.seed + 1);
  geometry.setAttribute('blade', new THREE.BufferAttribute(new Float32Array([-1, 0, 1, 0, 0, 1]), 2));
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(Float32Array.from({ length: blades.count * 4 }, random), 4));
  geometry.instanceCount = blades.count;
  return geometry;
}

function standingBlades(picture, view) {
  const material = new THREE.ShaderMaterial({ vertexShader: bladeVertex, fragmentShader: bladeFragment, lights: true, side: THREE.DoubleSide,
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.lights), view, { turf: { value: picture } }) });
  material.userData.outlineParameters = { visible: false };
  const mesh = new THREE.Mesh(bladeGeometry(), material);
  Object.assign(mesh, { frustumCulled: false, receiveShadow: true, visible: false });
  return mesh;
}

const feet = ['LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase'];
const point = new THREE.Vector3(), placement = new THREE.Matrix4();

function bootShadows(capacity) {
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vPlace; varying float vStrength; attribute float strength; void main() { vPlace = position.xy * 2.; vStrength = strength; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vPlace; varying float vStrength; void main() { float fade = max(0., 1. - length(vPlace)); gl_FragColor = vec4(0., .012, 0., fade * fade * vStrength); }' });
  material.userData.outlineParameters = { visible: false };
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, capacity);
  mesh.geometry.setAttribute('strength', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

function placeBootShadows(mesh, players) {
  const strength = mesh.geometry.attributes.strength;
  let used = 0;
  for (const player of players) {
    if (player.offPitch || !player.model.visible) continue;
    for (const foot of feet) {
      if (used === mesh.count) break;
      player.bones[foot].getWorldPosition(point);
      strength.setX(used, bootShadow.opacity * Math.max(0, 1 - point.y / bootShadow.clearHeight));
      placement.makeRotationX(-Math.PI / 2).scale(new THREE.Vector3(bootShadow.size, bootShadow.size, 1)).setPosition(point.x, .004, point.z);
      mesh.setMatrixAt(used++, placement);
    }
  }
  for (; used < strength.count; used++) strength.setX(used, 0);
  strength.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
}

export function createCloseGround(scene, { turf: [{ material }], shade }) {
  const view = { closeness: { value: 0 }, standing: { value: 0 }, focus: { value: new THREE.Vector2() } };
  const { endAtBoards } = detailTurf(material, view), grass = standingBlades(material.map, view), shadows = bootShadows(4 * 26);
  scene.add(grass, shadows);
  return {
    endAtBoards,
    update({ camera, runtime }, focus) {
      const distance = camera.position.distanceTo(focus), { smoothstep, lerp } = THREE.MathUtils;
      view.standing.value = 1 - smoothstep(distance, blades.cameraDistance * .75, blades.cameraDistance);
      view.closeness.value = 1 - smoothstep(distance, settings.closeDistance, settings.wideDistance);
      grass.visible = view.standing.value > 0;
      grass.geometry.instanceCount = Math.ceil(blades.count * Math.min(1, view.standing.value * 1.4));
      shade.opacity = lerp(settings.shade.wide, settings.shade.close, view.closeness.value);
      view.focus.value.set(focus.x, focus.z);
      placeBootShadows(shadows, runtime.players);
    },
  };
}
