// A hand is only a few pixels in the TV camera. Select the detailed silhouette
// when the footballer's projected height is large enough to resolve the fingers.
const closeHeightPixels = 240;
const distantHeightPixels = 190;
const playerHeight = 1.8;

export function updateRosterDetail({ runtime, camera, renderer }) {
  const focalPixels = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  for (const player of runtime.players) {
    const body = player.body, models = body.userData.portraitDetail;
    if (!models || player.offPitch) continue;
    const height = playerHeight * focalPixels / Math.max(.1, camera.position.distanceTo(player.model.position));
    if (height >= closeHeightPixels) selectDetail(body, models, true);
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

function selectDetail(body, models, close) {
  body.geometry = close ? models.detail : models.distant;
  if (models.surface) models.surface.geometry = close ? models.nearPortrait : models.farPortrait;
}
