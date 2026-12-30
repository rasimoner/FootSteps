import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { simulationDurationTicks } from './duel-state.js';
import { hasDirectFreeKickView } from './free-kick-view-eligibility.js';
import { pointDistance, vectorLength } from './geometry.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { restartFacingTarget } from './restart-facing.js';
import { angleBetween, bearing } from './shielding.js';
import { simulationRuntime } from './simulation-runtime.js';

const { refereeing, deadBalls, match, passing } = MATCH_SIM_DATA, { begin, wall } = RESTART_DATA, RADIANS = Math.PI / 180;

/* A dead ball is played as soon as the man who plays it is ready and the rules allow it. Those who are only on their way back to their
   places keep nobody waiting; who matters to a kick at goal, a corner or a penalty does. */
export function restartMayBegin(simulation, restart) {
  const runup = takesRunup(restart) ? RESTART_DATA.runup.minimumSeconds : 0;
  return takerIsReady(simulation, restart) && refereeAllows(simulation, restart) && opponentsKeepAway(simulation, restart, runup) && formationStands(simulation, restart);
}

export function takerIsReady(simulation, restart) {
  const taker = takerOf(simulation, restart);
  if (restart.kind === 'throwIn') return restart.stage !== 'positioning';
  // A run-up goes on from the run that has brought him there; without one he has to stand at the ball.
  const { metres, speed } = takesRunup(restart) ? begin.runup : begin.kick;
  return taker.duel.state !== 'grounded' && pointDistance(taker.position, taker.target) <= metres && vectorLength(taker.velocity) <= speed
    && turnedAway(simulation, restart, taker) <= begin.takerTurnDegrees * RADIANS;
}

// A short goal kick is played from the stand, like any other short pass.
export const takesRunup = ({ kind, delivery }) => !!delivery?.target && !(kind === 'goalKick' && delivery.kind === 'short');

const takerOf = (simulation, { takerId }) => simulationRuntime(simulation).byId.get(takerId);

// How long he takes over a foul depends on what it was: a card or a penalty takes its time.
const refereeAllows = ({ referee: { stoppage }, tick }, { sinceTick, kind }) => kind === 'throwIn' || tick >= (stoppage?.readyTick ?? sinceTick + simulationDurationTicks(refereeing.whistleSeconds));

// Whether they are all as far away as they have to be, or will be `seconds` from now.
export function opponentsKeepAway(simulation, restart, seconds = 0) {
  const metres = restart.kind === 'throwIn' ? deadBalls.throwOpponentDistance : refereeing.restartDistance, isClosed = closedArea(simulation, restart);
  return mustKeepAway(simulation, restart).every(({ sentOff, position, velocity }) => {
    const place = { x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds };
    return sentOff || pointDistance(place, restart.position) >= metres && !isClosed(place);
  });
}

// At a penalty his own side has to stay out as well.
function mustKeepAway({ teams }, { kind, teamId, takerId }) {
  const defending = teams.find(({ id }) => id !== teamId).players;
  return kind === 'penalty' ? teams.flatMap(({ players }) => players).filter(({ id, slot }) => id !== takerId && slot !== 'GK') : defending;
}

/* Nobody may be inside the penalty area at a penalty. At a goal kick those who had no time to leave it do not hold the kick up (law 16): they
   are on their way out, and far enough from the ball. */
function closedArea({ teams }, { kind, teamId }) {
  const team = kind === 'penalty' && teams.find(({ id }) => id !== teamId);
  return position => !!team && simulationPenaltyAreaContains(team, position);
}

function formationStands(simulation, restart) {
  if (restart.kind === 'penalty') return keeperStands(simulation, restart);
  if (isKickAtGoal(simulation, restart)) return wallStands(simulation, restart);
  return restart.input || restart.delivery?.kind !== 'cross' || isNearHisPlace(simulationRuntime(simulation).byId.get(restart.receiverId), begin.runnerMetres);
}

const isNearHisPlace = ({ position, target }, metres) => pointDistance(position, target) <= metres;

function keeperStands({ teams }, { teamId }) {
  const keeper = teams.find(({ id }) => id !== teamId).players.find(({ slot, sentOff }) => slot === 'GK' && !sentOff);
  return !keeper || isNearHisPlace(keeper, refereeing.restartPositionTolerance);
}

// The player can also play it on quickly instead, before the wall is up.
function isKickAtGoal({ teams }, restart) {
  if (restart.input && restart.input.action !== 'shot') return false;
  return restart.delivery?.kind === 'direct' || hasDirectFreeKickView(restart, teams.find(({ id }) => id === restart.teamId).direction);
}

function wallStands({ teams }, { teamId, position }) {
  const men = teams.find(({ id }) => id !== teamId).players.filter(({ slot, sentOff, target }) => slot !== 'GK' && !sentOff && pointDistance(target, position) <= refereeing.restartDistance + wall.radiusMargin);
  return men.every(man => isNearHisPlace(man, refereeing.restartPositionTolerance));
}

// Everybody is where he was going, stands still and looks at the ball.
export function everybodyIsSettled(simulation, restart) {
  return simulation.teams.every(({ players }) => players.every(player => player.sentOff || isSettled(simulation, player, restart)));
}

function isSettled(simulation, player, restart) {
  return player.duel.state !== 'grounded' && isNearHisPlace(player, refereeing.restartPositionTolerance) && vectorLength(player.velocity) <= match.kickoffReadySpeed
    && turnedAway(simulation, restart, player) <= passing.angleTolerance;
}

const turnedAway = (simulation, restart, player) => Math.abs(angleBetween(player.heading, bearing(player.position, restartFacingTarget(simulation, player, restart))));
