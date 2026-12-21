import { observeSimulationReceivingTurn } from './receiving-turn.js';
import { simulationGoalFrameContact, reflectSimulationGoalFrame } from './goal-frame.js';
import { advanceSimulationShotBall } from './shot-step.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { simulationRuntime } from './simulation-runtime.js';
import { recordSimulationNutmeg } from './ground-skills.js';
import { predictSimulationBall } from './ball-physics.js';
import { earliestSimulationBallContact } from './ball-contact.js';
import { controlSimulationBall } from './ball-possession.js';
import { resolveSimulationBallOut, simulationBallExitFraction } from './ball-restart.js';

export function advanceSimulationFreeBall(simulation, yielding, control) {
  if (simulation.ball.shot) { advanceSimulationShotBall(simulation, yielding); return; }
  const before = { position: { ...simulation.ball.position }, velocity: { ...simulation.ball.velocity },
    height: simulation.ball.height, verticalVelocity: simulation.ball.verticalVelocity, flight: simulation.ball.flight };
  const after = predictSimulationBall(before, MATCH_SIM_DATA.clock.stepSeconds);
  Object.assign(simulation.ball, after);
  const motion = { before, after, manualId: control?.playerId };
  const contact = earliestSimulationBallContact(simulation, motion);
  if (resolveFreeBallFrame(simulation, { before, after }, contact)) return;
  let continuation = { before, startTime: simulation.time - MATCH_SIM_DATA.clock.stepSeconds, seconds: MATCH_SIM_DATA.clock.stepSeconds };
  if (contact && contact.fraction <= simulationBallExitFraction({ before, after })) continuation = controlSimulationBall(simulation, contact, motion) ?? continuation;
  resolveSimulationBallOut(simulation, continuation.before, continuation);
  recordSimulationNutmeg(simulation, before);
  observeSimulationReceivingTurn(simulation);
}

export function recordSimulationPossessionTime(simulation) {
  const ball = simulation.ball, seconds = MATCH_SIM_DATA.clock.stepSeconds;
  if (!ball.restart) recordTeamPossession(simulation, seconds);
  const owner = simulationRuntime(simulation).byId.get(ball.ownerId);
  if (owner) simulation.statistics.teams[owner.teamId].controlSeconds += seconds;
}

function recordTeamPossession(simulation, seconds) {
  const statistics = simulation.statistics, teamId = simulation.ball.teamId;
  const team = statistics.teams[teamId];
  if (statistics.possessionTeamId !== teamId) { team.possessions++; statistics.possessionTeamId = teamId; }
  team.possessionSeconds += seconds;
}

function resolveFreeBallFrame(simulation, motion, contact) {
  const seconds = MATCH_SIM_DATA.clock.stepSeconds;
  const frame = simulationGoalFrameContact({ ...motion, seconds });
  if (!frame || (contact && contact.fraction < frame.fraction)) return false;
  if (frame.fraction > simulationBallExitFraction(motion)) return false;
  const time = simulation.time - seconds + frame.fraction * seconds;
  const remaining = (1 - frame.fraction) * seconds;
  const before = reflectSimulationGoalFrame(simulation, frame, { time, remaining });
  resolveSimulationBallOut(simulation, before, { startTime: time, seconds: remaining });
  return true;
}
