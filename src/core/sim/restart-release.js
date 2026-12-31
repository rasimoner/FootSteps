import MATCH_SIM_DATA from '../../data/match-sim.json';
import { emitSimulationEvent } from './ball-events.js';
import { acquireSimulationBall } from './ball-possession.js';
import { releaseSimulationPass } from './pass-execution.js';
import { releaseSimulationPenalty, releaseSimulationShot } from './shot-execution.js';
import { evaluateSimulationPenalty } from './penalty-decision.js';
import { simulationRuntime } from './simulation-runtime.js';
import { pointDistance, pointTowards } from './geometry.js';
import { simulationShortRestartTarget } from './restart-layout.js';
import { simulationFreeKickShot } from './restart-decision.js';
import { reactSimulationWall } from './wall-reaction.js';
import { throwBallIn, thrownTo } from './throw-in.js';
import RESTART_DATA from '../../data/match-sim-restarts.json';

import { releaseManualRestart } from './manual-strike.js';
import { cornerPowerOf } from './served-corner.js';

export function releasePositionedSimulationRestart(simulation) {
  const restart = simulation.ball.restart, players = simulationRuntime(simulation).byId;
  const taker = players.get(restart.takerId), receiver = players.get(restart.receiverId);
  const opponents = simulation.teams.find(team => team.id !== restart.teamId).players.filter(player => !player.sentOff);
  const nearestOpponentDistance = Math.min(...opponents.map(player => pointDistance(player.position, restart.position)));
  acquireSimulationBall(simulation, taker);
  Object.assign(simulation.ball, { position: { ...restart.position }, heldBy: null, height: 0, verticalVelocity: 0 });
  emitSimulationEvent(simulation, { type: restart.kind, kind: restart.delivery?.kind, fromId: taker.id, toId: receiver.id, teamId: restart.teamId,
    fromPos: { ...restart.position }, toPos: { ...receiver.position }, success: true, temporaryRestart: false, nearestOpponentDistance });
  if (restart.input && !restart.delivery?.served) releaseManualRestart(simulation, taker, restart);
  else if (restart.kind === 'penalty') releasePenalty(simulation, taker);
  else if (restart.kind === 'freeKick' && restart.delivery.kind === 'direct') releaseFreeKick(simulation, taker);
  else releaseRestartPass(simulation, { taker, receiver, restart });
  simulation.referee.stoppage = null;
  reactSimulationWall(simulation, restart);
}

function releaseFreeKick(simulation, taker) {
  releaseSimulationShot(simulation, taker, simulationFreeKickShot(simulation, taker));
  simulation.ball.shot.freeKick = true;
  Object.assign(simulation.events[simulation.ball.shot.eventIndex], { restartKind: 'freeKick' });
}

function releaseRestartPass(simulation, { taker, receiver, restart }) {
  if (restart.kind === 'goalKick' && restart.delivery?.receiverId) {
    const lofted = restart.delivery.kind === 'long';
    releaseSimulationPass(simulation, taker, { toId: receiver.id, lofted, restartKind: restart.kind, target: metOnHisWay(receiver, { restart, lofted }) });
    return;
  }
  if (restart.delivery?.kind === 'cross') {
    releaseSimulationPass(simulation, taker, { toId: receiver.id, lofted: true, cross: true, restartKind: restart.kind, ...servedTo(receiver, restart) });
    return;
  }
  const distance = restart.kind === 'goalKick' ? MATCH_SIM_DATA.deadBalls.goalKickDistance : MATCH_SIM_DATA.refereeing.restartPassDistance;
  releaseSimulationPass(simulation, taker, { toId: receiver.id, lofted: false, restartKind: restart.kind,
    target: simulationShortRestartTarget(restart.position, restart.kind === 'throwIn' ? thrownTo(restart.position, receiver) : receiver.position, distance) });
  Object.assign(simulation.events.at(-1), { restartKind: restart.kind, temporaryRestart: false });
  if (restart.kind !== 'throwIn') return;
  throwBallIn(simulation.ball, { pace: MATCH_SIM_DATA.deadBalls.throwSpeed });
}

// A corner is hit hard at the place that the runs are for, any other cross to where its man is going to be.
function servedTo({ position, velocity }, restart) {
  const { leadSeconds } = RESTART_DATA.delivery, { runs, target } = restart.delivery;
  return runs ? { target: { ...target }, powerFactor: cornerPowerOf(restart) } : { target: { x: position.x + velocity.x * leadSeconds, y: position.y + velocity.y * leadSeconds } };
}

// He may still be running to where he was going to take it: then it comes to him on the way there.
function metOnHisWay({ position, limits }, { restart: { position: spot, delivery: { target } }, lofted }) {
  const { overGroundSpeed, throughAirSeconds } = RESTART_DATA.goalKick.flight, seconds = lofted ? throughAirSeconds : pointDistance(spot, target) / overGroundSpeed;
  return pointTowards(position, target, limits.maxSpeed * seconds);
}

function releasePenalty(simulation, taker) {
  releaseSimulationPenalty(simulation, taker, evaluateSimulationPenalty(simulation, taker));
}
