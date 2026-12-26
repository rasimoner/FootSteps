import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime } from './simulation-runtime.js';
import { integrateSimPlayer, faceSimulationPlayer } from './player-movement.js';
import { separateSimulationBodies } from './body-contact.js';
import { recoverSimulationDefender } from './duel-state.js';
import { simulationRestartLayout } from './restart-layout.js';
import { usesPositionedSimulationRestarts, nearestSimulationRestartPlayer, nearestSimulationThrower, selectSimulationRestartTaker, usesSimulationRestartSpecialist } from './restart-state.js';
import { releasePositionedSimulationRestart } from './restart-release.js';
import { pointDistance } from './geometry.js';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { planSimulationRestart, simulationRestartStrikePosition } from './restart-decision.js';
import { simulationPenaltyKeeperTarget } from './penalty-decision.js';

export function preparePositionedSimulationRestart(simulation, control) {
  const restart = simulation.ball.restart;
  if (!restart || !usesPositionedSimulationRestarts(simulation)) return false;
  prepareRestartParticipants(simulation, restart);
  if (restart.takerId == null) return true;
  prepareRestartDelivery(simulation, restart, control);
  acceptRestartInput(restart, control);
  restart.targets ??= simulationRestartLayout(simulation, restart);
  positionRestartPlayers(simulation, restart, control);
  if (restart.stage === 'runup') advanceRestartRunup(simulation, restart);
  else if (restart.stage === 'ready') advanceRestartWindup(simulation, restart);
  else if (restartPlayersReady(simulation, restart, control)) stageRestart(simulation, restart, control);
  return true;
}

function prepareRestartDelivery(simulation, restart, control) {
  if (isManualGoalKick(restart, control)) {
    prepareManualGoalKick(simulation, restart);
    return;
  }
  const id = restart.delivery?.receiverId, player = simulationRuntime(simulation).byId.get(id);
  if (id && (!player || player.sentOff)) { restart.delivery = null; restart.targets = null; restart.stage = 'positioning'; }
  restart.delivery ??= planSimulationRestart(simulation, restart, control?.derby && control.playerId === restart.takerId);
  if (restart.delivery.receiverId) restart.receiverId = restart.delivery.receiverId;
}

function isManualGoalKick(restart, control) {
  return restart.kind === 'goalKick' && control?.derby && restart.takerId === control.playerId;
}

function prepareManualGoalKick(simulation, restart) {
  if (restart.delivery?.receiverId) {
    const team = simulation.teams.find(candidate => candidate.id === restart.teamId);
    const nearest = nearestSimulationRestartPlayer(team.players.filter(player => player.id !== restart.takerId && player.slot !== 'GK'), restart.position);
    if (nearest) restart.receiverId = nearest.id;
    restart.targets = null;
    restart.stage = 'positioning';
  }
  restart.delivery = { kind: 'short' };
}

function prepareRestartParticipants(simulation, restart) {
  const players = simulationRuntime(simulation).byId, team = simulation.teams.find(team => team.id === restart.teamId);
  const roster = simulation.teams.flatMap(team => team.players.map(player => player.id)).join(':');
  if (restart.roster !== roster) { restart.targets = null; restart.roster = roster; restart.stage = 'positioning'; simulation.ball.heldBy = null; }
  restart.position ??= { ...simulation.ball.position };
  restart.sinceTick ??= simulation.tick;
  restart.stage ??= 'positioning';
  replaceMissingTaker(simulation, team, restart);
  if (restart.takerId == null) return;
  if (!validRestartReceiver(players.get(restart.receiverId), restart)) {
    restart.receiverId = nearestSimulationRestartPlayer(team.players.filter(player => player.id !== restart.takerId), restart.position)?.id ?? restart.takerId;
    restart.targets = null;
  }
}

function validRestartReceiver(receiver, restart) {
  return receiver && !receiver.sentOff && receiver.id !== restart.takerId;
}

function validRestartTaker(taker, outfieldOnly) {
  return taker && !taker.sentOff && !(outfieldOnly && taker.slot === 'GK');
}

function replaceMissingTaker(simulation, team, restart) {
  const taker = simulationRuntime(simulation).byId.get(restart.takerId);
  const throwing = restart.kind === 'throwIn', specialist = usesSimulationRestartSpecialist(simulation, team, restart);
  if (validRestartTaker(taker, throwing || specialist)) return;
  const player = specialist ? selectSimulationRestartTaker(simulation, team, restart)
    : throwing ? nearestSimulationThrower(team, restart.position) : nearestSimulationRestartPlayer(team.players, restart.position);
  restart.takerId = player?.id ?? null;
  restart.targets = null;
  if (specialist) {
    restart.delivery = null;
    delete restart.input;
    restart.stage = 'positioning';
    if (simulation.referee.stoppage) simulation.referee.stoppage.takerId = restart.takerId;
  }
}

function positionRestartPlayers(simulation, restart, control) {
  const quickThrow = control?.derby && restart.kind === 'throwIn';
  for (const team of simulation.teams) for (const player of team.players) {
    player.gait = quickThrow && player.id === restart.takerId ? 'sprint' : 'run';
    moveRestartPlayer(simulation, player, restart);
  }
  separateSimulationBodies(simulation);
}

function moveRestartPlayer(simulation, player, restart) {
  player.motionMode = null;
  if (findsHisPlaceTaken(simulation, player, restart)) restart.targets[player.id] = { ...player.position };
  player.target = player.id === restart.takerId && restart.delivery?.target ? simulationRestartStrikePosition(restart)
    : restart.targets[player.id] ?? { ...player.position };
  const anticipating = simulationPenaltyKeeperTarget(simulation, restart, player);
  if (anticipating) { player.target = anticipating; player.motionMode = 'jockey'; player.facingTarget = restart.position; }
  player.role = 'restart';
  recoverSimulationDefender(simulation, player);
  const settled = pointDistance(player.position, player.target) <= MATCH_SIM_DATA.movement.arrivalRadius;
  integrateSimPlayer(player);
  if (!settled) return;
  faceSimulationPlayer(player, restartFacingTarget(simulation, player, restart));
}

// Somebody stands where he was going: next to him will do, as long as he is no nearer to the ball than he may be.
function findsHisPlaceTaken(simulation, player, restart) {
  const place = restart.targets[player.id], { restartPositionTolerance, restartClearance } = MATCH_SIM_DATA.refereeing;
  if (!place || player.id === restart.takerId || !(player.push?.lastTick >= simulation.tick - 1)) return false;
  return pointDistance(player.position, place) <= restartPositionTolerance
    && pointDistance(player.position, restart.position) >= pointDistance(place, restart.position) - restartClearance;
}

function restartFacingTarget(simulation, player, restart) {
  const receiver = simulationRuntime(simulation).byId.get(restart.receiverId);
  const goal = { x: -simulation.teams.find(team => team.id !== restart.teamId).direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 };
  return player.id === restart.takerId ? restart.delivery?.target ?? (restart.kind === 'penalty' ? goal : receiver.position) : restart.position;
}

function opponentsClear(simulation, restart) {
  const opponents = simulation.teams.find(team => team.id !== restart.teamId);
  return opponents.players.every(player => player.sentOff ||
    pointDistance(player.position, restart.position) >= MATCH_SIM_DATA.deadBalls.throwOpponentDistance);
}

function throwReady(simulation, restart) {
  const ball = simulation.ball, taker = simulationRuntime(simulation).byId.get(restart.takerId);
  return pointDistance(ball.position, restart.position) <= MATCH_SIM_DATA.clock.epsilon
    && !ball.height && !ball.verticalVelocity && !Math.hypot(ball.velocity.x, ball.velocity.y)
    && pointDistance(taker.position, restart.position) <= MATCH_SIM_DATA.movement.arrivalRadius
    && throwerSet(taker) && opponentsClear(simulation, restart);
}

// The receiver can still be moving. Turn toward the target during the overhead windup.
function throwerSet(taker) {
  return taker.duel.state !== 'grounded' && Math.hypot(taker.velocity.x, taker.velocity.y) <= MATCH_SIM_DATA.match.kickoffReadySpeed;
}

function restartPlayersReady(simulation, restart, control) {
  if (control?.derby && restart.kind === 'throwIn') return throwReady(simulation, restart);
  if ((simulation.tick - restart.sinceTick) * MATCH_SIM_DATA.clock.stepSeconds < MATCH_SIM_DATA.refereeing.restartMinimumSeconds) return false;
  return simulation.teams.every(team => team.players.every(player => player.sentOff || restartPlayerReady(simulation, player, restart)));
}

function restartPlayerReady(simulation, player, restart) {
  return player.duel.state !== 'grounded' && pointDistance(player.position, player.target) <= MATCH_SIM_DATA.refereeing.restartPositionTolerance
    && Math.hypot(player.velocity.x, player.velocity.y) <= MATCH_SIM_DATA.match.kickoffReadySpeed && facingRestartTarget(simulation, player, restart);
}

function facingRestartTarget(simulation, player, restart) {
  const target = restartFacingTarget(simulation, player, restart);
  const angle = Math.atan2(target.y - player.position.y, target.x - player.position.x) - player.heading;
  return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) <= MATCH_SIM_DATA.passing.angleTolerance;
}

function acceptRestartInput(restart, control) {
  if (restart.kind === 'throwIn' && (restart.input || restart.stage === 'ready')) return;
  if (control?.restart && restart.takerId === control.playerId) restart.input = control.restart;
}

function stageRestart(simulation, restart, control) {
  if (control?.derby && control.playerId === restart.takerId && !restart.input) {
    control.waiting = restart.kind;
    return;
  }
  beginRestartWindup(simulation, restart);
}

function beginRestartWindup(simulation, restart) {
  restart.stage = 'ready';
  restart.readyTime = simulation.time;
  if (restart.delivery?.target) { restart.stage = 'runup'; return; }
  if (restart.kind !== 'throwIn') { releasePositionedSimulationRestart(simulation); return; }
  simulation.ball.heldBy = restart.takerId;
  simulation.ball.height = MATCH_SIM_DATA.goalkeeper.carryHeight;
}

function advanceRestartRunup(simulation, restart) {
  const taker = simulationRuntime(simulation).byId.get(restart.takerId);
  const ready = simulation.time - restart.readyTime >= RESTART_DATA.runup.minimumSeconds;
  if (ready && pointDistance(taker.position, restart.position) <= RESTART_DATA.runup.contactDistance) releasePositionedSimulationRestart(simulation);
}

function advanceRestartWindup(simulation, restart) {
  const settings = MATCH_SIM_DATA.deadBalls;
  const progress = Math.min(1, (simulation.time - restart.readyTime) / settings.throwWindupSeconds);
  simulation.ball.height = MATCH_SIM_DATA.goalkeeper.carryHeight + (settings.throwHeight - MATCH_SIM_DATA.goalkeeper.carryHeight) * progress;
  if (progress >= 1 && opponentsClear(simulation, restart)) releasePositionedSimulationRestart(simulation);
}
