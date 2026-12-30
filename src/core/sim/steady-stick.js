import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance } from './geometry.js';

const { offDegrees, withinMetres, leadSeconds } = PLAYER_DEFENCE.thumb, MOST_TURN = offDegrees * Math.PI / 180;

/* A thumb on glass never lies quite where it is meant to, and a man whose direction trembles loses speed. Whoever steers his man at the ball of the other side, or
   hardly beside it, goes where the man on it has it a moment later, as anybody does who runs at a ball that moves, but never far from the way he is shown to the ball;
   any other way he goes as he is steered. */
export function steadyAtBall({ ball }, { position }, control) {
  const { stick, victim } = control, metres = pointDistance(position, ball.position);
  if (!stick.strength || !metres || metres > withinMetres) return control;
  const toBall = wayTo(position, ball.position);
  if (Math.abs(turnBetween(toBall, Math.atan2(stick.y, stick.x))) > MOST_TURN) return control;
  const soon = { x: ball.position.x + victim.velocity.x * leadSeconds, y: ball.position.y + victim.velocity.y * leadSeconds };
  const way = toBall + Math.min(MOST_TURN, Math.max(-MOST_TURN, turnBetween(toBall, wayTo(position, soon))));
  return { ...control, stick: { ...stick, x: Math.cos(way), y: Math.sin(way) } };
}

const wayTo = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
