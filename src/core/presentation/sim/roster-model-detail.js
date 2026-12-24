import { sizeOf } from '../match3d/newview/rig.js';

// A hand is only a few pixels in the TV camera. Select the detailed silhouette
// when the footballer's projected height is large enough to resolve the fingers.
const closeHeightPixels = 240;
const distantHeightPixels = 190;
// of the footballer everyone is made from; his own is that times his size
const playerHeight = 1.8;

export function updateRosterDetail({ runtime, camera, renderer }) {
  const focalPixels = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  for (const player of runtime.players) {
    const body = player.body, models = body.userData.portraitDetail;
    if (!models || player.offPitch) continue;
    const height = playerHeight * sizeOf(player) * focalPixels / Math.max(.1, camera.position.distanceTo(player.model.position));
    if (models.levels) selectLevel(body, models, height);
    else if (height >= closeHeightPixels) selectDetail(body, models, true);
    else if (height <= distantHeightPixels) selectDetail(body, models, false);
  }
}

export function releaseRosterGeometry(body) {
  for (const geometry of body.userData.ownedPortraitGeometries ?? []) geometry.dispose();
}

export function releaseCareerActor(body) {
  releaseRosterGeometry(body);
  body.material.map?.dispose();
  body.material.dispose();
  body.skeleton.dispose();
}

// A level is entered a little later than it is left, so a player on the edge does not flicker between two.
function selectLevel(body, models, height) {
  const { levels, heights } = models;
  let { level } = models;
  while (level < heights.length && height >= heights[level].enter) level++;
  while (level > 0 && height <= heights[level - 1].leave) level--;
  models.level = level;
  body.geometry = models.lining.geometry = levels[level].body;
  models.surface.geometry = levels[level].head;
  models.lining.visible = level > 0;
  if (models.hair) models.hair.visible = level === heights.length;
}

function selectDetail(body, models, close) {
  body.geometry = close ? models.detail : models.distant;
  if (models.surface) models.surface.geometry = close ? models.nearPortrait : models.farPortrait;
}
