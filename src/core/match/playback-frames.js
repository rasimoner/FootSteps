import MATCH_SIM_DATA from '../../data/match-sim.json';
import { captureSimulationReceivingTurnIntent } from '../sim/receiving-turn.js';
import { captureSimulationTrapIntent } from '../sim/first-touch-technique.js';
import { foreseeSimulationTaking } from '../sim/ball-taking.js';
import { activeStrike } from '../sim/strike-process.js';
import { firstTimeStrike } from '../sim/first-time-strike.js';
import { readiedStrike } from '../sim/manual-held-strike.js';
import { keeperThrowAt } from '../sim/keeper-throw.js';
import { playerCourse } from '../sim/player-movement.js';
import { runsInTheOpen } from '../sim/open-run.js';
import { captureKeeperPresentation } from './keeper-presentation.js';
import { capturePresentationContacts } from './presentation-contacts.js';
import { usesNaturalMatchClock } from '../sim/simulation-clock.js';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';

export function captureSimulationFrame(simulation) {
  const punt = simulation.ball.heldBy != null && simulation.ball.keeperPunt;
  return { tick: simulation.tick, time: simulation.time, physicsTime: simulation.physicsTime, matchTime: simulation.matchTime, half: simulation.match.half,
    phase: simulation.match.phase, teamsRelocated: usesNaturalMatchClock(simulation),
    players: simulation.teams.flatMap(team => team.players.map(player => ({ id: player.id, teamId: team.id, number: player.number,
      direction: team.direction, slot: player.slot, velocity: { ...player.velocity }, heading: player.heading,
      role: player.role, gait: player.gait, motionMode: player.motionMode, keeper: structuredClone(player.keeper), duel: structuredClone(player.duel),
      keeperPresentation: captureKeeperPresentation(simulation, player),
      position: { ...player.position }, fitness: player.attributes.fitness, playedSeconds: player.workload.playedSeconds,
      distanceMetres: player.workload.distanceMetres, sentOff: player.sentOff, push: capturePush(player.push) }))),
    ball: { position: { ...simulation.ball.position }, height: simulation.ball.height, velocity: { ...simulation.ball.velocity },
      verticalVelocity: simulation.ball.verticalVelocity, spin: { ...simulation.ball.spin }, heldBy: punt?.dropPoint ? null : simulation.ball.heldBy,
      ...(punt ? { keeperPunt: { keeperId: punt.keeperId, dropAt: punt.dropTick * MATCH_SIM_DATA.clock.stepSeconds,
        kickAt: punt.kickTick * MATCH_SIM_DATA.clock.stepSeconds, dropPoint: punt.dropPoint && { ...punt.dropPoint } } } : {}), keeperThrow: captureKeeperThrow(simulation.ball),
      strike: captureStrike(simulation), taking: foreseeSimulationTaking(simulation), readied: readiedStrike(simulation), controlledBy: simulation.ball.ownerId, trapIntent: captureSimulationTrapIntent(simulation), receivingTurnIntent: captureSimulationReceivingTurnIntent(simulation), carry: structuredClone(simulation.ball.carry), course: courseOfCarrier(simulation), restart: structuredClone(simulation.ball.restart),
      passTechnique: structuredClone(simulation.passing.technique ?? null),
      lastTouchId: simulation.ball.lastTouchId, shot: structuredClone(simulation.ball.shot),
      ownerId: simulation.ball.ownerId ?? simulation.ball.carry?.playerId ?? null, teamId: simulation.ball.teamId },
    contacts: capturePresentationContacts(simulation),
    statistics: Object.fromEntries(Object.entries(simulation.statistics.teams).map(([id, stats]) => [id, { ...stats }])) };
}

function courseOfCarrier(simulation) {
  const { ball, teams } = simulation, carrierId = ball.ownerId ?? ball.carry?.playerId, carrier = carrierId == null ? null : teams.flatMap(team => team.players).find(({ id }) => id === carrierId);
  return carrier ? { ...playerCourse(carrier, { plants: usesCareerGameplayRules(simulation) }), knocksOn: runsInTheOpen(simulation, carrier) } : null;
}

function captureKeeperThrow({ heldBy, keeperThrow }) {
  return heldBy != null && keeperThrow ? { keeperId: keeperThrow.keeperId, releaseAt: keeperThrowAt(keeperThrow) } : null;
}

function capturePush(push) {
  return push ? { byId: push.byId, x: push.x, y: push.y, lastAt: push.lastTick * MATCH_SIM_DATA.clock.stepSeconds, staggers: push.staggers } : null;
}

// The swing he is in, or the one with which he is going to meet a ball that comes to him.
function captureStrike(simulation) {
  const strike = activeStrike(simulation.ball) ?? firstTimeStrike(simulation);
  if (!strike) return null;
  const { playerId, action, style, lofted, technique, foot, beganAt, committedAt, contactAt, target, met } = strike;
  return { playerId, action, style, lofted, technique, foot, beganAt, committedAt, contactAt, target: target && { ...target }, ...(met ? { met: structuredClone(met) } : {}) };
}

export function refreshPlaybackFrame(playback, simulation) {
  playback.frame = captureSimulationFrame(simulation);
  playback.previousFrame = null;
  playback.displaySeconds = simulation.time;
  playback.displayMatchSeconds = simulation.matchTime;
}
