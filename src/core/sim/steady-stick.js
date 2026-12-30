import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance } from './geometry.js';

const { offDegrees, withinMetres } = PLAYER_DEFENCE.thumb, STRAIGHT_ENOUGH = Math.cos(offDegrees * Math.PI / 180);

/* A thumb on glass never lies quite where it is meant to, and a man whose direction trembles loses speed. Whoever steers his man at the ball of the other side, or
   hardly beside it, goes straight at it; any other way he goes as he is steered. */
export function steadyAtBall({ ball }, { position }, control) {
  const { stick } = control, metres = pointDistance(position, ball.position);
  if (!stick.strength || !metres || metres > withinMetres) return control;
  const ahead = { x: (ball.position.x - position.x) / metres, y: (ball.position.y - position.y) / metres };
  if (ahead.x * stick.x + ahead.y * stick.y < STRAIGHT_ENOUGH * Math.hypot(stick.x, stick.y)) return control;
  return { ...control, stick: { ...stick, ...ahead } };
}
