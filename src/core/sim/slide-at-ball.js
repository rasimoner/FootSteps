import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { predictSimulationBall } from './ball-physics.js';
import { pointDistance, subtractPoints, vectorLength } from './geometry.js';
import { predictSimulationPlayerPosition } from './player-arrival.js';
import { simulationRuntime } from './simulation-runtime.js';
import { beginSimulationTackle, tickAfter } from './tackle-start.js';

const { clock: { stepSeconds }, duels } = MATCH_SIM_DATA, { taking: { feetMetres } } = BODY_DATA, settings = PLAYER_DEFENCE.slide;

/* A ball that nobody has at his feet, a pass on its way or one pushed too far, he slides into the way of: his leg lies where it will come by,
   at the moment it does. Says whether there was such a ball to go for. */
export function slideAtFreeBall(simulation, player) {
  const { ball } = simulation;
  if (ball.ownerId != null || ball.heldBy != null || ball.shot || ball.teamId === player.teamId && ball.flight) return false;
  const meeting = whereHeMeetsIt(simulation, player);
  if (!meeting) return false;
  const { at, seconds, velocity } = meeting;
  player.velocity = velocity;
  beginSimulationTackle(simulation, player, { victim: nearestOpponent(simulation, player, at), kind: 'sliding', manual: true });
  Object.assign(player.duel.tackle, { manual: true, aim: at, aimError: 0, pastAim: settings.pastBallMetres, direction: Math.atan2(at.y - player.position.y, at.x - player.position.x), contactTick: tickAfter(simulation, seconds) });
  return true;
}

// The first moment at which his leg gets to the ball; if it never does, the one at which it comes nearest to that, as long as that is within a slide.
function whereHeMeetsIt(simulation, player) {
  const { ball } = simulation;
  let best = null;
  for (let seconds = duels.standingSeconds; seconds <= settings.longestSeconds; seconds += stepSeconds) {
    const { position: at, height } = predictSimulationBall(ball, seconds);
    if (height > duels.footRadius) continue;
    if (isAtTheirFeet(simulation, player, at)) break;
    const velocity = thrownInto(player, at), slider = { ...player, velocity, target: at, motionMode: 'tackling', gait: 'sprint' };
    const short = pointDistance(predictSimulationPlayerPosition(slider, seconds).position, at) - duels.slidingContactReach;
    if (short <= 0) return { at, seconds, velocity };
    if (short < (best?.short ?? settings.missesByMetres)) best = { at, seconds, velocity, short };
  }
  return best;
}

// He pushes himself off into the slide, however slowly he went before.
function thrownInto({ position, velocity, limits: { maxSpeed } }, at) {
  const way = subtractPoints(at, position), push = settings.pushSpeed / Math.max(vectorLength(way), Number.EPSILON);
  const thrown = { x: velocity.x + way.x * push, y: velocity.y + way.y * push }, share = Math.min(1, maxSpeed / vectorLength(thrown));
  return { x: thrown.x * share, y: thrown.y * share };
}

// By then somebody of theirs has it, unless it is still the one who has just pushed it ahead of him.
function isAtTheirFeet(simulation, player, at) {
  const { id, position } = nearestOpponent(simulation, player, at), { carry, flight } = simulation.ball;
  return id !== (carry?.playerId ?? flight?.fromId) && pointDistance(position, at) <= feetMetres;
}

// Whose legs he may hit instead.
function nearestOpponent(simulation, { teamId }, at) {
  const others = simulationRuntime(simulation).players.filter(({ teamId: side, sentOff }) => side !== teamId && !sentOff);
  return others.reduce((nearest, other) => pointDistance(other.position, at) < pointDistance(nearest.position, at) ? other : nearest);
}
