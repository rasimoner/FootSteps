import RESTART_DATA from '../../data/match-sim-restarts.json';

const { besideTouchlineDegrees } = RESTART_DATA.runup.corner, turn = besideTouchlineDegrees * Math.PI / 180;

/* Straight behind a corner stands the flag. So the man who takes it comes from outside the touchline, on the pitch side of the flag, and runs past it.
   `metres` is how far from the ball he is. */
export function cornerRunup({ x, y }, metres) {
  return { x: x - Math.sign(x) * Math.sin(turn) * metres, y: y + Math.sign(y) * Math.cos(turn) * metres };
}
