import { multiAirBallFree } from './multi-air-contact.js';
import { receivingTurnBallFree, receivingTurnReadPending } from './receiving-turn.js';
import { simulationPlayerAvailable } from './duel-state.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { pointSquaredDistance, clampSimValue } from './geometry.js';
import { predictSimulationBall } from './ball-physics.js';
import { simulationPlayerArrival } from './player-arrival.js';
import { simulationRuntime } from './simulation-runtime.js';

export function updateSimulationBallChasers(simulation) {
  const ball = simulation.ball;
  if (!simulationNeedsBallChasers(ball)) return;
  if (ball.restart) { chaseSimulationBall(simulation, simulationRuntime(simulation).byId.get(ball.restart.takerId), 'restart'); return; }
  const receiver = simulationRuntime(simulation).byId.get(ball.flight?.toId);
  if (receiver) chaseSimulationBall(simulation, receiver, 'receive');
  for (const team of simulation.teams) {
    const selected = nearestBallChasers(team, ball);
    for (const player of selected) {
      if (player.id === receiver?.id) continue;
      chaseSimulationBall(simulation, player, ball.flight ? 'intercept' : 'recover');
    }
  }
}

function nearestBallChasers(team, ball) {
  const selected = [], candidates = team.players.filter(player => simulationPlayerAvailable(player) && player.id !== ball.excludedId && player.id !== ball.carry?.playerId);
  for (let index = 0; index < MATCH_SIM_DATA.passing.chasePlayersPerTeam; index++) {
    let nearest = null, minimum = Infinity;
    for (const player of candidates) {
      if (selected.includes(player)) continue;
      const distance = pointSquaredDistance(player.position, ball.position);
      if (distance < minimum) { nearest = player; minimum = distance; }
    }
    if (nearest) selected.push(nearest);
  }
  return selected;
}

function canChaseSimulationBall(simulation, player) {
  return simulationPlayerAvailable(player) && !receivingTurnReadPending(simulation, player);
}

function chaseSimulationBall(simulation, player, role) {
  if (!canChaseSimulationBall(simulation, player)) return;
  const runtime = simulationRuntime(simulation), ball = simulation.ball;
  const { reactionTicks, lookSeconds } = attentionOf(player, role === 'receive' && ball.flight.called);
  if (simulation.tick < setOffAt(ball) + reactionTicks) return;
  let chase = runtime.chaseTicks.get(player.id);
  if (!chase || simulation.tick >= chase.nextTick) {
    chase = { target: simulationInterceptPlan(player, ball, lookSeconds).target, nextTick: simulation.tick + reactionTicks };
    runtime.chaseTicks.set(player.id, chase);
  }
  player.target = chase.target;
  player.role = role;
  player.gait = 'sprint';
  player.coveringId = null;
  player.laneTargetId = null;
}

// When the ball was last sent on its way.
const setOffAt = ball => ball.flight?.launchTick ?? ball.shot?.launchTick ?? (multiAirBallFree(ball) ? ball.carry.touchTick : 0);

// Whom the player has called has his eye on the ball before it is struck, and goes to meet it.
const attentionOf = ({ limits: { reactionTicks } }, isCalled) => isCalled ? { reactionTicks: 1, lookSeconds: MATCH_SIM_DATA.clock.stepSeconds }
  : { reactionTicks, lookSeconds: MATCH_SIM_DATA.passing.chaseStepSeconds };

export function simulationInterceptTarget(player, ball) {
  return simulationInterceptPlan(player, ball).target;
}

export function simulationInterceptPlan(player, ball, lookSeconds = MATCH_SIM_DATA.passing.chaseStepSeconds) {
  const settings = MATCH_SIM_DATA.passing;
  let predicted = ball, reachable = false;
  for (let time = 0; time <= settings.chaseHorizonSeconds; time += lookSeconds) {
    predicted = predictSimulationBall(ball, time);
    if (predicted.height > MATCH_SIM_DATA.ball.reachableHeight) continue;
    if (Math.max(0, simulationPlayerArrival(player, predicted.position) - player.limits.reactionSeconds) <= time) {
      const pitch = MATCH_SIM_DATA.pitch;
      reachable = Math.abs(predicted.position.x) <= pitch.length / 2 && Math.abs(predicted.position.y) <= pitch.width / 2;
      break;
    }
  }
  return { target: fitBallChaseTarget(predicted.position), reachable };
}

function fitBallChaseTarget(position) {
  const pitch = MATCH_SIM_DATA.pitch;
  return { x: clampSimValue(position.x, -pitch.length / 2, pitch.length / 2), y: clampSimValue(position.y, -pitch.width / 2, pitch.width / 2) };
}

function simulationNeedsBallChasers(ball) {
  return ball.ownerId == null && (!ball.carry || receivingTurnBallFree(ball) || multiAirBallFree(ball));
}
