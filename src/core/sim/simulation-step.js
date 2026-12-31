import { updateOpponentCoach } from './opponent-coach.js';
import { steerManualPlayer } from './manual-owner.js';
import { finishSimulationKeeperRush } from './keeper-rushing.js';
import { advanceSimulationClock, isNaturalGoalBreak } from './simulation-clock.js';
import { applySimulationCommands } from './substitutions.js';
import { consumeSimulationFitness } from './player-workload.js';
import { prepareSimulationMatch } from './match-lifecycle.js';
import { preparePositionedSimulationRestart } from './restart-step.js';
import { prepareSimulationKeepers, settleStoppedShots } from './keeper-positioning.js';
import { advanceSimulationKeeperPossession, gatherFromGround } from './keeper-possession.js';
import { prepareSimulationDefenders, finishSimulationTackles } from './defending.js';
import { prepareSimulationShoulders, recordSimulationShoulders } from './shoulder-duels.js';
import { finishOwnedBallShoulder } from './owned-ball-shoulder.js';
import { finishSimulationPushes } from './push-consequences.js';
import { trackSimulationBeats } from './beat-tracking.js';
import { recordSimulationCarryDistance } from './dribbling.js';
import { prepareSimulationFoulRestart, finishSimulationFoulRestart } from './foul-restart.js';
import { updateSimulationReferee } from './refereeing.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { validateSimBall } from './validation.js';
import { integrateSimPlayer } from './player-movement.js';
import { brakeOf } from './defender-footwork.js';
import { sendTakerToBall } from './ball-taking.js';
import { foreseeFirstTimeStrike } from './first-time-strike.js';
import { watchSimulationBall } from './ball-watching.js';
import { aimsRoundBodies } from './body-paths.js';
import { separateSimulationBodies } from './body-contact.js';
import { followCall } from './second-man.js';
import { noteLedMan } from './led-man.js';
import { noteLetGo } from './shadowing.js';
import { noteSteeredMan } from './steered-man.js';
import { updateOffBallDecisions } from './off-ball-roles.js';
import { holdDefenceTogether } from './team-defence.js';
import { beginSimTransition, updateSimPhase } from './simulation-phases.js';
import { captureSimulationPlayerPositions } from './ball-contact.js';
import { updateSimulationBallChasers } from './ball-chasing.js';
import { prepareSimulationOwner, finishSimulationOwnerStep } from './owner-decision.js';
import { advanceSimulationFreeBall, recordSimulationPossessionTime } from './ball-step.js';
import { simulationOffsideInterference } from './offside.js';
import { clearSimulationShotLane } from './shot-spacing.js';
import { prepareAcrobatics } from './acrobatics.js';
import { prepareAerialChallenges } from './aerial-challenge.js';
import { prepareSimulationBicycle } from './bicycle.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { strikeDue } from './strike-process.js';
import { readyManualBall } from './manual-held-strike.js';
import { observeSimulationOffBallRuns } from './off-ball-run-observation.js';
import { observePossessionCommentary } from './possession-commentary.js';

export function stepSimulation(simulation, replayBall, control) {
  if (simulationStepStopped(simulation, replayBall)) return simulation;
  if (replayBall !== undefined) applyOffBallReplay(simulation, replayBall);
  advanceSimulationClock(simulation);
  if (prepareLiveSimulationStep(simulation, replayBall, control)) return simulation;
  updateTeamDecisions(simulation, control);
  if (replayBall === undefined) readyManualBall(simulation, control);
  const owned = simulation.ball.ownerId != null;
  const yielding = replayBall === undefined ? prepareBallMovement(simulation, owned, control) : null;
  if (replayBall === undefined) watchSimulationBall(simulation, control);
  // Decisions read the same positions; neither team's integration gets a first-mover advantage.
  const aims = aimsRoundBodies(simulation, control);
  const followsLine = usesCareerGameplayRules(simulation);
  for (const team of simulation.teams) for (const player of team.players) integrateSimPlayer(player, control, { aim: aims.get(player), brake: brakeOf(simulation, player), followsLine });
  separateSimulationBodies(simulation);
  if (replayBall === undefined) {
    observePossessionCommentary(simulation, control);
    finishBallMovement(simulation, owned, { control, yielding });
    observeSimulationOffBallRuns(simulation);
    consumeSimulationFitness(simulation);
  }
  return simulation;
}

function updateTeamDecisions(simulation, control) {
  followCall(simulation, control);
  noteLetGo(simulation, control);
  noteLedMan(simulation, control);
  noteSteeredMan(simulation, control);
  for (const team of simulation.teams) {
    updateSimPhase(simulation, team);
    updateOffBallDecisions(simulation, team, control?.playerId);
    holdDefenceTogether(simulation, team, control?.playerId);
  }
}

function prepareBallMovement(simulation, owned, control) {
  const sharedRules = usesCareerGameplayRules(simulation);
  if (sharedRules) prepareSimulationShoulders(simulation);
  prepareSimulationDefenders(simulation, control);
  if (!owned && !simulation.referee.stoppage) updateSimulationBallChasers(simulation);
  sendTakerToBall(simulation, control);
  if (simulation.ball.heldBy == null) prepareSimulationOwner(simulation, control);
  prepareSimulationKeepers(simulation);
  if (!sharedRules) prepareSimulationShoulders(simulation);
  if (control?.derby) steerManualPlayer(simulation, control);
  prepareSimulationFoulRestart(simulation);
  prepareSimulationBicycle(simulation, control);
  prepareAcrobatics(simulation, control);
  prepareAerialChallenges(simulation, control);
  return prepareBallFlight(simulation, owned, control);
}

// A ball that flies in this step, from the start or from a strike inside it, meets players along their own paths.
function prepareBallFlight(simulation, owned, control) {
  if (!owned || strikeDue(simulation)) captureSimulationPlayerPositions(simulation);
  return owned ? undefined : clearSimulationShotLane(simulation, control);
}

function finishBallMovement(simulation, owned, { control, yielding }) {
  if (simulationOffsideInterference(simulation)) return;
  if (simulation.referee.stoppage) { finishSimulationFoulRestart(simulation); return; }
  if (simulation.ball.heldBy != null) { advanceSimulationKeeperPossession(simulation, control); recordSimulationPossessionTime(simulation); return; }
  recordSimulationCarryDistance(simulation);
  if (owned) finishSimulationOwnerStep(simulation, control);
  else advanceSimulationFreeBall(simulation, yielding, control);
  finishSimulationKeeperRush(simulation);
  gatherFromGround(simulation);
  recordSimulationShoulders(simulation);
  finishOwnedBallShoulder(simulation);
  finishSimulationPushes(simulation);
  finishSimulationTackles(simulation, control);
  trackSimulationBeats(simulation);
  updateSimulationReferee(simulation);
  recordSimulationPossessionTime(simulation);
  foreseeFirstTimeStrike(simulation);
}

function applyOffBallReplay(simulation, ball) {
  // Retained only for the bit-for-bit off-ball regression fixture, never used by the laboratory game.
  validateSimBall(ball, simulation.teams);
  if (ball.teamId !== simulation.ball.teamId) beginSimTransition(simulation, ball.teamId);
  simulation.ball = { teamId: ball.teamId, position: { ...ball.position } };
}

export function advanceSimulation(simulation, input) {
  if (!Number.isFinite(input.seconds) || input.seconds < 0) throw new RangeError('Elapsed seconds must be finite and non-negative.');
  if (input.ball !== undefined) validateSimBall(input.ball, simulation.teams);
  if (simulation.paused) return simulation;
  simulation.accumulator += input.seconds;
  const { stepSeconds, epsilon } = MATCH_SIM_DATA.clock;
  while (!simulation.paused && simulation.accumulator + epsilon >= stepSeconds) {
    stepSimulation(simulation, input.ball);
    simulation.accumulator = Math.max(0, simulation.accumulator - stepSeconds);
  }
  return simulation;
}

function simulationHasEnded(simulation, replayBall) {
  return replayBall === undefined && simulation.match.phase === 'ended';
}

function simulationStepStopped(simulation, replayBall) {
  return simulation.paused || simulationHasEnded(simulation, replayBall);
}

function prepareLiveSimulationStep(simulation, replayBall, control) {
  if (replayBall !== undefined) return false;
  applySimulationCommands(simulation);
  updateOpponentCoach(simulation);
  simulation.liveBall = true;
  settleStoppedShots(simulation);
  const preparingHalf = simulation.match.phase === 'half';
  const goalBreak = isNaturalGoalBreak(simulation);
  const prepared = prepareSimulationMatch(simulation, control) || preparePositionedSimulationRestart(simulation, control);
  if (prepared && !goalBreak && (!preparingHalf || !simulation.clock.pauseHalfPreparation)) consumeSimulationFitness(simulation);
  return prepared;
}
