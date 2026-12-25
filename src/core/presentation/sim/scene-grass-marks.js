import { createSimulationOffsideLine } from './scene-offside.js';
import { createTurfSpray } from './scene-turf-spray.js';

// What the scene draws on the grass besides the players and the ball. A replay shows only what belongs to its moment.
export function createGrassMarks(scene) {
  const offsideLine = createSimulationOffsideLine(scene), turfSpray = createTurfSpray(scene);
  return {
    observe(frame) { offsideLine.paint(frame); turfSpray.observe(frame); },
    replay: turfSpray.paint,
    reset: turfSpray.reset,
  };
}
