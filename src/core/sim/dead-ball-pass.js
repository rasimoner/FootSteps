import STRIKE_DATA from '../../data/match-sim-strikes.json';
import { pointDistance } from './geometry.js';
import { beginStrike, commitStrike } from './strike-process.js';

/* A pass off a ball that lies on its spot: the taker stands behind it, then swings through it. */
export function deadBallStance(ball, target) {
  const distance = pointDistance(ball, target) || 1, { forward } = STRIKE_DATA.ballSpot;
  return { x: ball.x - (target.x - ball.x) / distance * forward, y: ball.y - (target.y - ball.y) / distance * forward };
}

// The whistle has gone in this step; the wind-up starts with the next one.
export function beginDeadBallPass(simulation, taker, pass) {
  const beganAt = simulation.time;
  commitStrike(simulation, beginStrike(simulation, taker, { action: 'pass', beganAt, pass }), { earliest: beganAt + STRIKE_DATA.pass.plannedWindupSeconds });
}
