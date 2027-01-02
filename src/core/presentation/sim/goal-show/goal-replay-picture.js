import { drawScenePicture } from '../scene-picture.js';

/* The picture of a replay. It leaves a strip at the bottom of the canvas to the footprints, so that they never stand on a man or on the ball. */
export function createReplayPicture(stage) {
  return {
    // `foot` is the height of the strip.
    draw({ position, look, fov }, foot) {
      const { renderer, camera, width, height } = stage;
      renderer.setViewport(0, foot, width, height - foot);
      Object.assign(camera, { aspect: width / (height - foot), fov });
      camera.position.copy(position);
      camera.lookAt(look);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      drawScenePicture(stage, look);
    },
    close() { stage.renderer.setViewport(0, 0, stage.width, stage.height); },
  };
}
