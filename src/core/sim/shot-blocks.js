import BALL_DATA from '../../data/ball-physics.json';
import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import { predictSimulationBall } from './ball-physics.js';
import { thrownBack } from './ball-impact.js';
import { emitSimulationEvent } from './ball-events.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { vectorLength } from './geometry.js';
import { seeDeflection } from './keeper-reaction.js';
import { simulationShotProjectsInsideGoal } from './shot-trajectory.js';

export function blockSimulationShot(simulation, contact, motion) {
  const ball = simulation.ball, shot = ball.shot, player = contact.player;
  const touching = predictSimulationBall(motion.before, contact.fraction * motion.seconds);
  const time = motion.startTime + contact.fraction * motion.seconds;
  const previous = contact.previous;
  const position = { x: previous.x + (player.position.x - previous.x) * contact.fraction,
    y: previous.y + (player.position.y - previous.y) * contact.fraction };
  const reflected = thrownBack(touching, bodySurface(player, { x: touching.position.x - position.x, y: touching.position.y - position.y }));
  const remaining = (1 - contact.fraction) * motion.seconds;
  emitSimulationEvent(simulation, { type: 'block', time, fromId: player.id, toId: shot.fromId, fromPos: position, toPos: { ...touching.position }, height: touching.height, success: true });
  simulation.statistics.teams[player.teamId].blocks++;
  shot.assistId = null;
  Object.assign(ball, predictSimulationBall(reflected, remaining), { ownerId: null, lastTouchId: player.id, lastTouchTeamId: player.teamId,
    excludedId: player.id, controlAfterTick: simulation.tick + player.limits.reactionTicks, assist: null, backpassTeamId: null });
  // One that only changes its way is still a shot, and the keeper has to deal with it.
  if (isStillAShot(simulation, reflected)) seeDeflection(simulation, motion.startTime + motion.seconds);
  else shot.rebound = true;
  return { before: reflected, startTime: time, seconds: remaining };
}

const isStillAShot = (simulation, ball) => usesCareerGameplayRules(simulation) && vectorLength(ball.velocity) >= KEEPER_DECISIONS.deflected.leastSpeed && simulationShotProjectsInsideGoal(simulation, ball);

// A body gives way more than a post does, and goes itself; legs that brace against a shot lean back a little, so the ball comes off them upwards.
function bodySurface({ velocity }, { x, y }) {
  const { restitution, friction, tilt } = BALL_DATA.body, length = Math.hypot(x, y) || 1, level = Math.cos(tilt) / length;
  return { normal: { x: x * level, y: y * level, up: Math.sin(tilt) }, restitution, friction, moving: { x: velocity.x, y: velocity.y, up: 0 } };
}
