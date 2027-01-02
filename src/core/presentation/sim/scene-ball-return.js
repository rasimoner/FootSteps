import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import { rolled } from './scene-rolling-ball.js';

const { settle } = DRIBBLE_VIEW, NOBODYS = { touch: null, held: null, carrierId: null, settling: null };

/* How the drawn ball gets back to where the motor has it, once nobody dribbles it. One that is left behind rolls there,
   bending its way no more than a ball on grass does. */
export function rollBack(ball, { motor, seconds }) {
  const goal = motor.clone().sub(ball.motor).divideScalar(seconds).setY(0).addScaledVector(motor.clone().sub(ball.position).setY(0), 1 / settle.homingSeconds);
  bendWay(ball, goal, { seconds });
  ball.position.addScaledVector(ball.velocity, seconds).setY(motor.y);
  Object.assign(ball, NOBODYS);
}

/* A ball that nobody is at never turns sharply: it slows down first, or comes round in a curve. */
export function bendWay({ velocity }, goal, { seconds, hardest = settle.homingPush }) {
  const push = goal.sub(velocity).clampLength(0, hardest * seconds), speed = velocity.length();
  if (speed < settle.freeSpeed) return velocity.add(push);
  const along = velocity.clone().multiplyScalar(push.dot(velocity) / speed ** 2);
  return velocity.add(along).add(push.sub(along).clampLength(0, settle.bendSpeed * seconds * speed));
}

/* One he has knocked on rolls on in front of him. If he slows down after all, or has sent it off too hard, it loses its pace
   sooner than the grass would take it until he is near it again. It keeps its way: only a foot sends it another one. */
export function holdBack(ball, path, seconds) {
  const metresAhead = after => rolled(ball, after).sub(path.positionAt(after)).setY(0).length(), speed = ball.velocity.length(), farthest = path.knocksOn ? settle.knockedMetres : settle.keptMetres;
  if (speed === 0 || metresAhead(settle.meetsSeconds) <= farthest) return;
  const alongWithHim = path.velocityAt(0).dot(ball.velocity) / speed, slower = alongWithHim - Math.max(0, metresAhead(0) - farthest) / settle.homingSeconds;
  ball.velocity.setLength(Math.max(0, slower, speed - settle.knockedPush * seconds));
}

/* One that is struck, or flies, goes the motor's way. What is between the two fades until the strike, which `left` counts,
   and the drawn ball leaves the way it was on without a jerk. */
export function settleDown(ball, { motor, seconds, left }) {
  const before = ball.position.clone(), settling = settlingOf(ball, { motor, seconds, left });
  settling.age += seconds;
  ball.position.copy(motor).add(offsetAt(settling));
  ball.velocity.copy(ball.position).sub(before).setY(0).divideScalar(seconds);
  Object.assign(ball, NOBODYS, { settling });
}

// A strike that is put off, or that he only now decides on, begins it again from where the ball has got to.
function settlingOf(ball, { motor, seconds, left }) {
  const { settling: last } = ball;
  if (last && Math.abs((left ?? last.lasts - last.age) - (last.lasts - last.age)) < seconds / 2) return last;
  const from = ball.position.clone().sub(ball.motor).setY(0), apart = ball.velocity.clone().sub(motor.clone().sub(ball.motor).divideScalar(seconds)).setY(0);
  return { from, apart: apart.length() < settle.tamedSpeed ? apart.clampLength(0, settle.speed) : apart.set(0, 0, 0), age: 0, lasts: left ?? Math.max(settle.seconds, from.length() / settle.speed) };
}

function offsetAt({ from, apart, age, lasts }) {
  const share = lasts > age ? age / lasts : 1, rest = (1 - share) ** 2;
  return from.clone().multiplyScalar(rest * (1 + 2 * share)).addScaledVector(apart, rest * share * lasts);
}
