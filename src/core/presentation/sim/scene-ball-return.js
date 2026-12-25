import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';

const { settle } = DRIBBLE_VIEW, NOBODYS = { touch: null, held: null, carrierId: null };

/* How the drawn ball gets back to where the motor has it, once nobody dribbles it. One that is left behind rolls there,
   bending its way no more than a ball on grass does. */
export function rollBack(ball, { motor, seconds }) {
  const goal = motor.clone().sub(ball.motor).divideScalar(seconds).setY(0).addScaledVector(motor.clone().sub(ball.position).setY(0), 1 / settle.homingSeconds);
  bendWay(ball, goal, seconds);
  ball.position.addScaledVector(ball.velocity, seconds).setY(motor.y);
  Object.assign(ball, NOBODYS);
}

/* A ball that nobody is at never turns sharply: it slows down first, or comes round in a curve. */
export function bendWay({ velocity }, goal, seconds) {
  const push = goal.sub(velocity).clampLength(0, settle.homingPush * seconds), speed = velocity.length();
  if (speed < settle.freeSpeed) return velocity.add(push);
  const along = velocity.clone().multiplyScalar(push.dot(velocity) / speed ** 2);
  return velocity.add(along).add(push.sub(along).clampLength(0, settle.bendSpeed * seconds * speed));
}

// One that is struck, or flies, goes the motor's way; what is between the two fades until the strike, which `left` counts.
export function settleDown(ball, { motor, seconds, left }) {
  const before = ball.position.clone(), offset = before.clone().sub(ball.motor).setY(0), needed = Math.max(settle.seconds, offset.length() / settle.speed);
  offset.multiplyScalar(1 - Math.min(1, seconds / Math.max(seconds, left ?? needed)));
  ball.position.copy(motor).add(offset);
  ball.velocity.copy(ball.position).sub(before).setY(0).divideScalar(seconds);
  Object.assign(ball, NOBODYS);
}
