import { predictSimulationBall, simulationBallDescentSeconds } from './ball-physics.js';
import { noSpin } from './ball-spin.js';

const falling = (height, verticalVelocity) => ({ position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, height, verticalVelocity, spin: noSpin() });

/* A ball that somebody lets drop from a height, by itself or with the pace it has: `onto` is the height at which a foot takes that pace
   from it, so that it does not come up again. */
export const dropSeconds = ({ height, verticalVelocity = 0, onto = 0 }) => simulationBallDescentSeconds(falling(height, verticalVelocity), onto);

export function droppedFor({ height, verticalVelocity = 0, onto = 0 }, seconds) {
  if (height <= onto || seconds >= dropSeconds({ height, verticalVelocity, onto })) return { height: onto, verticalVelocity: 0 };
  const { height: now, verticalVelocity: speed } = predictSimulationBall(falling(height, verticalVelocity), seconds);
  return { height: now, verticalVelocity: speed };
}
