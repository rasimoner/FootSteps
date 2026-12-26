// One picture of the match, the same for live play, replays and the archive: light and shadows follow what the camera
// looks at, players near it get their full detail, and the canvas gives up sharpness when a phone cannot keep up.
import { Vector3 } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { pictureStretch } from '../frame-pace.js';
import { updateRosterDetail } from './roster-model-detail.js';
import { createCloseGround } from './scene-close-ground.js';
import { pictureOf } from './scene-in-picture.js';

const { renderer: resolution, closeGround: { sun: light } } = SIM_VIEW_DATA;
const forward = new Vector3(), focus = new Vector3();
const farthestFocus = 60;
const outlined = 1; // the layer of everything drawn a second time for its outline

// Where the middle of the picture meets the pitch.
export function pictureFocus(camera) {
  camera.getWorldDirection(forward);
  const distance = forward.y < -.02 ? Math.min(farthestFocus, camera.position.y / -forward.y) : farthestFocus;
  return focus.copy(camera.position).addScaledVector(forward, distance).setY(0);
}

const sunOffset = new Vector3(-30, 60, 40);
const acrossLight = new Vector3().crossVectors(new Vector3(0, 1, 0), sunOffset).normalize();
const upLight = new Vector3().crossVectors(sunOffset, acrossLight).normalize();
const bodyMargin = 1.5;

// Only footballers the shadow picture can hold are drawn into it.
function castShadows(players, look, half) {
  for (const { body, model } of players) {
    const away = forward.copy(model.position).sub(look);
    const casts = Math.abs(away.dot(acrossLight)) < half + bodyMargin && Math.abs(away.dot(upLight)) < half + bodyMargin;
    body.castShadow = casts;
    for (const part of body.children) part.castShadow = casts && part.receiveShadow;
  }
}

function aimLight({ camera, runtime, stadium: { sun } }, look) {
  const close = camera.position.distanceTo(look) < light.closeDistance;
  const half = close ? light.closeHalfWidth : light.wideHalfWidth, frame = sun.shadow.camera;
  castShadows(runtime.players, look, half);
  sun.target.position.copy(look);
  sun.position.copy(look).add(sunOffset);
  if (frame.right === half) return;
  Object.assign(frame, { left: -half, right: half, top: half, bottom: -half });
  frame.updateProjectionMatrix();
}

// Steps the picture's sharpness down while frames stay slow. When the smallest picture is no faster than the first,
// sharpness was never the reason (the phone's own battery saver holds it at 30 frames a second) and the full one returns.
// Pictures that are meant to come less often are not slow.
export function createResolutionGuard(renderer) {
  const sharpest = renderer.getPixelRatio(), frames = [];
  let previous = null, firstPace = null, settled = false;
  function judge(pace) {
    if (pace <= resolution.slowFrameMs * pictureStretch()) return;
    firstPace ??= pace;
    const ratio = renderer.getPixelRatio(), smallest = Math.min(sharpest, resolution.minimumPixelRatio);
    settled = ratio <= smallest;
    if (!settled) renderer.setPixelRatio(Math.max(smallest, ratio - resolution.pixelRatioStep));
    else if (pace > firstPace * resolution.worthwhileGain && ratio < sharpest) renderer.setPixelRatio(sharpest);
  }
  return now => {
    const elapsed = previous == null ? Infinity : now - previous;
    previous = now;
    if (settled || elapsed > resolution.pauseMs) return;
    frames.push(elapsed);
    if (frames.length < resolution.judgedFrames) return;
    frames.sort((shorter, longer) => shorter - longer);
    judge(frames[frames.length >> 1]);
    frames.length = 0;
  };
}

// What a stage needs for its pictures: sharp shadows and, on the broadcast turf, close grass.
export function equipPicture(stage) {
  const { scene, renderer, stadium: { sun, turf } } = stage;
  sun.shadow.mapSize.setScalar(light.mapSize);
  sun.shadow.normalBias = light.normalBias;
  stage.guardResolution = createResolutionGuard(renderer);
  if (turf) stage.closeGround = createCloseGround(scene, stage.stadium);
  return stage;
}

function prepareScenePicture(stage, look) {
  stage.guardResolution(performance.now());
  aimLight(stage, look);
  updateRosterDetail(stage);
  stage.closeGround?.update(stage, look);
}

// The first close shot would stand still while its shaders are built, so one is drawn under the loading screen.
function rehearseCloseShot(stage) {
  const { camera, runtime: { players } } = stage, view = camera.clone(), look = new Vector3(0, 1.2, 0);
  const star = players.find(({ body, offPitch }) => body.userData.portraitDetail?.hair && !offPitch) ?? players[0];
  if (!star) return;
  stage.rehearsed = true;
  const shown = players.map(({ model }) => model.visible);
  for (const player of players) player.model.visible = player === star;
  camera.position.copy(star.model.position).add({ x: 0, y: 1.6, z: 3 });
  camera.lookAt(look.add(star.model.position));
  drawScenePicture(stage, look);
  players.forEach(({ model }, index) => { model.visible = shown[index]; });
  camera.copy(view);
}

// Who is neither in the picture nor throws a shadow into it.
function outsidePicture({ camera, runtime: { players } }) {
  const inPicture = pictureOf(camera);
  return players.filter(({ model, body }) => model.visible && !body.castShadow && !inPicture(model.position)).map(({ model }) => model);
}

export function drawScenePicture(stage, look = pictureFocus(stage.camera)) {
  if (!stage.rehearsed) rehearseCloseShot(stage);
  prepareScenePicture(stage, look);
  const { scene, camera, renderer, outline } = stage, { layers: { mask } } = camera, outside = outsidePicture(stage);
  for (const model of outside) model.visible = false;
  stage.runtime.scaleOutlines(camera, renderer.domElement.width, renderer.domElement.height);
  renderer.render(scene, camera);
  camera.layers.set(outlined);
  outline.renderOutline(scene, camera);
  camera.layers.mask = mask;
  for (const model of outside) model.visible = true;
}
