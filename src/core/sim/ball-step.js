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
  advanceRollingSegment(simulation, { seconds: MATCH_SIM_DATA.clock.stepSeconds, manualId: control?.playerId });
}

/* A strike inside the step leaves the rest of it to the ball: whatever stands in its way is met there too. */
export function advanceStruckBall(simulation, contactTime) {
  const seconds = simulation.time - contactTime;
  if (seconds <= MATCH_SIM_DATA.clock.epsilon) return;
  if (simulation.ball.shot) advanceSimulationShotBall(simulation, null, seconds);
  else advanceRollingSegment(simulation, { seconds });
}

function advanceRollingSegment(simulation, { seconds, manualId }) {
  const before = { position: { ...simulation.ball.position }, velocity: { ...simulation.ball.velocity },
    height: simulation.ball.height, verticalVelocity: simulation.ball.verticalVelocity, flight: simulation.ball.flight };
  const after = predictSimulationBall(before, seconds), startTime = simulation.time - seconds;
  Object.assign(simulation.ball, after);
  const motion = { before, after, manualId, seconds, startTime };
  const contact = earliestSimulationBallContact(simulation, motion);
  if (resolveFreeBallFrame(simulation, { before, after, seconds }, contact)) return;
  let continuation = { before, startTime, seconds };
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
  const { seconds } = motion;
  const frame = simulationGoalFrameContact(motion);
  if (!frame || (contact && contact.fraction < frame.fraction)) return false;
  if (frame.fraction > simulationBallExitFraction(motion)) return false;
  const time = simulation.time - seconds + frame.fraction * seconds;
  const remaining = (1 - frame.fraction) * seconds;
  const before = reflectSimulationGoalFrame(simulation, frame, { time, remaining });
  resolveSimulationBallOut(simulation, before, { startTime: time, seconds: remaining });
  return true;
}
