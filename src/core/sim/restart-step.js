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
import { cornerPlaces } from './corner-plan.js';
import { serveCorner } from './served-corner.js';
import { simulationPenaltyKeeperTarget } from './penalty-decision.js';
import { hasDirectFreeKickView } from './free-kick-view-eligibility.js';
import { restartFacingTarget } from './restart-facing.js';
import { everybodyIsSettled, opponentsKeepAway, restartMayBegin, takerIsReady, takesRunup } from './restart-readiness.js';
import { pickUpForThrow } from './throw-in.js';
import { turnPowers } from './sharp-turn.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';

export function preparePositionedSimulationRestart(simulation, control) {
  const restart = simulation.ball.restart;
  if (!restart || !usesPositionedSimulationRestarts(simulation)) return false;
  prepareRestartParticipants(simulation, restart);
  if (restart.takerId == null) return true;
  prepareRestartDelivery(simulation, restart, control);
  restart.targets ??= simulationRestartLayout(simulation, restart);
  acceptRestartInput(simulation, restart, control);
  positionRestartPlayers(simulation, restart);
  advanceRestart(simulation, restart, control);
  return true;
}

// Once they all stand and it still may not begin, somebody has got to where he must not be: they are sent away again.
function advanceRestart(simulation, restart, control) {
  if (restart.stage === 'runup') { advanceRestartRunup(simulation, restart); return; }
  if (restart.stage === 'ready') { advanceRestartWindup(simulation, restart); return; }
  if (restart.kind === 'throwIn' && restart.stage === 'positioning') pickUpForThrow(simulation, restart);
  if (isTakenByPlayer(restart, control) && !restart.input) askPlayer(simulation, restart, control);
  else if (restartMayBegin(simulation, restart)) beginRestartWindup(simulation, restart);
  else if (everybodyIsSettled(simulation, restart)) restart.targets = null;
}

const isTakenByPlayer = ({ takerId }, control) => !!control?.derby && control.playerId === takerId;

/* The ball is the player's to play as soon as his man is there. The others go on to their places meanwhile, if he wants to wait for them; once
   they all stand there the match waits for him. */
function askPlayer(simulation, restart, control) {
  if (!takerIsReady(simulation, restart)) return;
  restart.isAsked = true;
  control.waiting = restart.kind;
  control.othersMove = !everybodyIsSettled(simulation, restart);
}

function prepareRestartDelivery(simulation, restart, control) {
  if (restart.isQuick) return;
  if (isManualGoalKick(restart, control)) {
    prepareManualGoalKick(simulation, restart);
    return;
  }
  const id = restart.delivery?.receiverId, player = simulationRuntime(simulation).byId.get(id);
  if (id && (!player || player.sentOff)) { restart.delivery = null; restart.targets = null; restart.stage = 'positioning'; }
  restart.delivery ??= planSimulationRestart(simulation, restart, isTakenByPlayer(restart, control));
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

function positionRestartPlayers(simulation, restart) {
  for (const team of simulation.teams) for (const player of team.players) moveRestartPlayer(simulation, player, restart);
  separateSimulationBodies(simulation);
}

function moveRestartPlayer(simulation, player, restart) {
  player.motionMode = null;
  if (findsHisPlaceTaken(simulation, player, restart)) restart.targets[player.id] = { ...player.position };
  player.target = player.id === restart.takerId && takesRunup(restart) ? simulationRestartStrikePosition(restart)
    : restart.targets[player.id] ?? { ...player.position };
  const anticipating = simulationPenaltyKeeperTarget(simulation, restart, player);
  if (anticipating) { player.target = anticipating; player.motionMode = 'jockey'; player.facingTarget = restart.position; }
  player.role = 'restart';
  // Nobody strolls to where the restart wants him.
  player.gait = pointDistance(player.position, player.target) > RESTART_DATA.begin.hurriesFromMetres ? 'sprint' : 'run';
  recoverSimulationDefender(simulation, player);
  const settled = pointDistance(player.position, player.target) <= MATCH_SIM_DATA.movement.arrivalRadius;
  // In a career match he stops as hard as he can, or he would run on past the ball and have to come back for it.
  integrateSimPlayer(player, undefined, { brake: usesCareerGameplayRules(simulation) ? turnPowers(player).brake : undefined, mayLeavePitch: restart.kind === 'corner' && player.id === restart.takerId });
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

/* What the player has pressed counts from the first moment on, and is played as soon as it may be. A throw is asked for once; a kick he can
   still think over until his man begins it. */
function acceptRestartInput(simulation, restart, control) {
  if (!isTakenByPlayer(restart, control)) return;
  if (restart.stage !== 'ready') restart.receiverId = control.throwsTo ?? restart.receiverId;
  const input = isStillOpen(restart) ? control.restart : null;
  if (!input || !restart.isAsked && isLinedUpFirst(simulation, restart, input)) return;
  restart.input = input;
  if (control.servesTo) serveCorner(restart, { name: control.servesTo, direction: directionOf(simulation, restart) });
  if (isPlayedQuickly(restart)) playQuickly(restart);
}

const directionOf = ({ teams }, { teamId }) => teams.find(({ id }) => id === teamId).direction;

const isStillOpen = ({ kind, stage, input }) => stage !== 'runup' && stage !== 'ready' && !(kind === 'throwIn' && input);

// A shot at goal is aimed from behind the ball.
const isLinedUpFirst = (simulation, restart, { action, careerRestart }) => !!careerRestart && action === 'shot' && hasDirectFreeKickView(restart, directionOf(simulation, restart));

const isPlayedQuickly = ({ kind, isAsked, input }) => !isAsked && input.action === 'pass' && (kind === 'freeKick' || kind === 'goalKick');

// Asked for before he has got there: he runs straight up to the ball and passes it, without taking a run at it first.
function playQuickly(restart) { Object.assign(restart, { isQuick: true, delivery: { kind: 'short' } }); }

function beginRestartWindup(simulation, restart) {
  restart.stage = 'ready';
  restart.readyTime = simulation.time;
  if (takesRunup(restart)) { takeRunup(simulation, restart); return; }
  if (restart.kind !== 'throwIn') releasePositionedSimulationRestart(simulation);
}

// They all set off with him.
function takeRunup(simulation, restart) {
  restart.stage = 'runup';
  if (restart.delivery.runs) Object.assign(restart.targets, cornerPlaces(simulation, restart, { isUnderWay: true }));
}

function advanceRestartRunup(simulation, restart) {
  const taker = simulationRuntime(simulation).byId.get(restart.takerId);
  const ready = simulation.time - restart.readyTime >= RESTART_DATA.runup.minimumSeconds;
  if (ready && pointDistance(taker.position, restart.position) <= RESTART_DATA.runup.contactDistance && opponentsKeepAway(simulation, restart)) releasePositionedSimulationRestart(simulation);
}

function advanceRestartWindup(simulation, restart) {
  const settings = MATCH_SIM_DATA.deadBalls;
  const progress = Math.min(1, (simulation.time - restart.readyTime) / settings.throwWindupSeconds);
  simulation.ball.height = MATCH_SIM_DATA.goalkeeper.carryHeight + (settings.throwHeight - MATCH_SIM_DATA.goalkeeper.carryHeight) * progress;
  if (progress >= 1 && opponentsKeepAway(simulation, restart)) releasePositionedSimulationRestart(simulation);
}
