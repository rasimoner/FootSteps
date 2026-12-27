import MATCH_SIM_DATA from '../../data/match-sim.json';
import BALL_DATA from '../../data/ball-physics.json';
import { wayBetweenWalls } from './ball-walls.js';

const { radius } = MATCH_SIM_DATA.ball, { goalWidth, goalHeight, length } = MATCH_SIM_DATA.pitch, { depthMetres, backHeightMetres, watchedSeconds, restitution, friction } = BALL_DATA.net;
const DROP = goalHeight - backHeightMetres, ROOF_LENGTH = Math.hypot(depthMetres, DROP), ROOF = { inwards: DROP / ROOF_LENGTH, down: depthMetres / ROOF_LENGTH };

/* The way of a ball that has crossed the line: it flies on until the net catches it, drops and rolls out inside the goal. `entering` is
   how it comes over the line. */
export const wayIntoNet = entering => wayBetweenWalls(entering, netsOf(Math.sign(entering.position.x)), watchedSeconds);

// The back of the net, its sides and its sloping roof.
function netsOf(end) {
  const back = length / 2 + depthMetres - radius, side = goalWidth / 2 - radius, yields = { restitution, friction };
  return [
    { ...yields, normal: { x: -end, y: 0, up: 0 }, beyond: ({ position }) => position.x * end - back },
    { ...yields, normal: { x: 0, y: -1, up: 0 }, beyond: ({ position }) => position.y - side },
    { ...yields, normal: { x: 0, y: 1, up: 0 }, beyond: ({ position }) => -position.y - side },
    { ...yields, normal: { x: -end * ROOF.inwards, y: 0, up: -ROOF.down },
      beyond: ({ position, height }) => (position.x * end - length / 2) * ROOF.inwards + (height + radius - goalHeight) * ROOF.down + radius },
  ];
}
