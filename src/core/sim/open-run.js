import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { subtractPoints } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';

const { openRun: settings } = MATCH_SIM_DATA.dribbling;
const along = (vector, { x, y }) => vector.x * x + vector.y * y, across = (vector, { x, y }) => Math.abs(vector.x * y - vector.y * x);

/* Who sprints with the ball does not take it along step by step: he knocks it on ahead of him and plays it again when he
   is nearly at it. He is faster like that, and for a while the ball is nearer to whoever comes at him. */
export function runsInTheOpen(simulation, owner) {
  const { velocity, motionMode, gait } = owner, speed = Math.hypot(velocity.x, velocity.y);
  if (gait !== 'sprint' || motionMode !== 'dribble' || speed < settings.fromSpeed || !mayKnockOn(simulation)) return false;
  const wanted = subtractPoints(owner.target, owner.position), distance = Math.hypot(wanted.x, wanted.y);
  return distance > 0 && along(wanted, velocity) > Math.cos(settings.straightRadians) * distance * speed;
}

// With a finger on a strike button he keeps the ball where he can strike it.
const mayKnockOn = simulation => usesCareerGameplayRules(simulation) && hasRoomAhead(simulation) && simulationRuntime(simulation).heldButton?.tick !== simulation.tick;

// The computer's man does so only with nobody in reach of his way; the player's is told to by his button.
const hasRoomAhead = ({ ownerDecision: { dribble } }) => (dribble?.safeSeconds ?? Infinity) >= settings.clearSeconds;

/* The ball still runs away from him, or is too far ahead to be played in his stride: he leaves it alone. One that rolls out
   of his way, or farther than he meant, he goes and gets. */
export function letsItRun(simulation, owner) {
  const { ball } = simulation;
  if (ball.carry?.playerId !== owner.id || ball.carry.skill || !runsInTheOpen(simulation, owner)) return false;
  const speed = Math.hypot(owner.velocity.x, owner.velocity.y), way = { x: owner.velocity.x / speed, y: owner.velocity.y / speed }, off = subtractPoints(ball.position, owner.position), ahead = along(off, way);
  if (ahead <= 0 || ahead > settings.farthestMetres || across(off, way) > settings.asideMetres) return false;
  return ahead > settings.catchMetres || along(ball.velocity, way) > speed;
}
