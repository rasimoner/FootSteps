import { MathUtils } from 'three';

/* Where a camera behind a restart looks: towards the target, and just so far down that the ball stands at `ballHeight` of the picture, above the buttons. -1 is
   the lower edge of the picture, 1 the upper one. */
export function lookPastTheBall({ fov, ballHeight }, { position, ball, target }) {
  const ballDown = Math.atan2(position.y, Math.hypot(ball.x - position.x, ball.z - position.z)), belowTheMiddle = Math.atan(-ballHeight * Math.tan(MathUtils.degToRad(fov / 2)));
  const metres = Math.hypot(target.x - position.x, target.z - position.z);
  return target.clone().setY(position.y - Math.tan(ballDown - belowTheMiddle) * metres);
}
