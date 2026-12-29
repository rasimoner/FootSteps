import { multiAirBallFree } from './multi-air-contact.js';
import { receivingTurnBallFree, receivingTurnReadPending } from './receiving-turn.js';
import { simulationPlayerAvailable } from './duel-state.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue, pointDistance, pointSquaredDistance, vectorLength } from './geometry.js';
import { predictSimulationBall } from './ball-physics.js';
import { whereHeMeetsBall } from './pass-meeting.js';
import { simulationPlayerArrival } from './player-arrival.js';
import { simulationRuntime } from './simulation-runtime.js';

export function updateSimulationBallChasers(simulation) {
  const ball = simulation.ball;
  if (!simulationNeedsBallChasers(ball)) return;
  if (ball.restart) { chaseSimulationBall(simulation, simulationRuntime(simulation).byId.get(ball.restart.takerId), 'restart'); return; }
  const receiver = simulationRuntime(simulation).byId.get(ball.flight?.toId);
  if (receiver) chaseSimulationBall(simulation, receiver, 'receive');
  for (const team of simulation.teams) {
    const selected = nearestBallChasers(team, ball).filter(player => player.id !== receiver?.id && !leavesBallToReceiver(simulation, player, receiver));
    for (const player of selected) chaseSimulationBall(simulation, player, ball.flight ? 'intercept' : 'recover');
  }
}

/* A pass that gets to its man before him is not worth a run: he does his work in the defence instead, and somebody is there when the
   ball comes. */
export function leavesBallToReceiver(simulation, player, receiver) {
  if (!usesCareerGameplayRules(simulation) || !receiver || receiver.teamId === player.teamId) return false;
  const { reachable, seconds } = simulationInterceptPlan(player, simulation.ball);
  return !reachable || seconds > secondsToReceiver(simulation.ball) + MATCH_SIM_DATA.passing.chaseStepSeconds;
}

function secondsToReceiver({ position, velocity, flight: { target } }) {
  return pointDistance(position, target) / (vectorLength(velocity) || 1);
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
  const { reactionTicks, targetFor } = attentionOf(simulation, player, role === 'receive' && ball.flight.called);
  if (simulation.tick < setOffAt(ball) + reactionTicks) return;
  let chase = runtime.chaseTicks.get(player.id);
  if (!chase || simulation.tick >= chase.nextTick) {
    chase = { target: targetFor(player, ball), nextTick: simulation.tick + reactionTicks };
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
const attentionOf = ({ teams }, { teamId, limits: { reactionTicks } }, isCalled) => {
  if (!isCalled) return { reactionTicks, targetFor: simulationInterceptTarget };
  const others = teams.find(({ id }) => id !== teamId).players.filter(simulationPlayerAvailable);
  return { reactionTicks: 1, targetFor: (player, ball) => fitBallChaseTarget(whereHeMeetsBall(player, ball, others)) };
};

export function simulationInterceptTarget(player, ball) {
  return simulationInterceptPlan(player, ball).target;
}

export function simulationInterceptPlan(player, ball) {
  const settings = MATCH_SIM_DATA.passing;
  let predicted = ball, reachable = false, time = 0;
  for (; time <= settings.chaseHorizonSeconds; time += settings.chaseStepSeconds) {
    predicted = predictSimulationBall(ball, time);
    if (predicted.height > MATCH_SIM_DATA.ball.reachableHeight) continue;
    if (Math.max(0, simulationPlayerArrival(player, predicted.position) - player.limits.reactionSeconds) <= time) {
      const pitch = MATCH_SIM_DATA.pitch;
      reachable = Math.abs(predicted.position.x) <= pitch.length / 2 && Math.abs(predicted.position.y) <= pitch.width / 2;
      break;
    }
  }
  return { target: fitBallChaseTarget(predicted.position), reachable, seconds: time };
}

function fitBallChaseTarget(position) {
  const pitch = MATCH_SIM_DATA.pitch;
  return { x: clampSimValue(position.x, -pitch.length / 2, pitch.length / 2), y: clampSimValue(position.y, -pitch.width / 2, pitch.width / 2) };
}

function simulationNeedsBallChasers(ball) {
  return ball.ownerId == null && (!ball.carry || receivingTurnBallFree(ball) || multiAirBallFree(ball));
}
