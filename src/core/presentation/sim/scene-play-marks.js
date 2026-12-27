import { createSimulationOffsideLine } from './scene-offside.js';
import { createTurfSpray } from './scene-turf-spray.js';
import { createGoalNets } from './scene-goal-nets.js';

// What play leaves behind besides the players and the ball, on the grass and in the nets. A replay shows only what belongs to its moment.
export function createPlayMarks(scene, stadium) {
  const offsideLine = createSimulationOffsideLine(scene), turfSpray = createTurfSpray(scene), nets = createGoalNets(stadium);
  return {
    observe(frame) { offsideLine.paint(frame); turfSpray.observe(frame); nets.observe(frame); },
    replay(time) { turfSpray.paint(time); nets.paint(time); },
    reset() { turfSpray.reset(); nets.reset(); },
  };
}
