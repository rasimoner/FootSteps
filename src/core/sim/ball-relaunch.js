import MATCH_SIM_DATA from '../../data/match-sim.json';
import { launchToArriveIn } from './ball-launch.js';
import { usualSpin } from './ball-spin.js';

const { gravity } = MATCH_SIM_DATA.ball, THROUGH_THE_MIDDLE = { right: 0, above: 0 };

/* A match saved before balls felt the air and spun may have one on its way. It was struck to come down somewhere after so long: it still
   does, with the pace that takes now. Gives false for a ball that knows its spin already. */
export function relaunchSavedBall(ball) {
  if (!ball || ball.spin) return false;
  const seconds = secondsWithoutAir(ball), { position, velocity } = ball, bend = (ball.shot?.curveAcceleration ?? 0) * seconds ** 2 / 2;
  if (seconds > MATCH_SIM_DATA.clock.epsilon) {
    const landing = { x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds + bend };
    Object.assign(ball, launchToArriveIn(ball, { position: landing, height: 0 }, { seconds, contact: THROUGH_THE_MIDDLE }));
  } else ball.spin = usualSpin(ball);
  if (ball.shot) delete ball.shot.curveAcceleration;
  return true;
}

const secondsWithoutAir = ({ height, verticalVelocity }) => (verticalVelocity + Math.sqrt(verticalVelocity ** 2 + 2 * gravity * height)) / gravity;
