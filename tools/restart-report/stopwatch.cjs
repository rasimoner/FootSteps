const { clock, refereeing: { restartPositionTolerance, restartDistance }, deadBalls: { throwOpponentDistance }, match: { kickoffReadySpeed }, pitch: { length, penaltyDepth, penaltyWidth } } = require('../../src/data/match-sim.json');
const { metres } = require('../dribble-report/moments.cjs');

/* Times one restart after the other of a match that goes on step by step: how long until the taker is at the ball, until the last opponent is as
   far away as the laws want him, until the taker begins his run-up or his throw, and until the ball is in play. */
function restartWatch() {
  const restarts = [];
  let running = null;
  return { restarts, watch(simulation) {
    const { ball: { restart }, match } = simulation;
    if (running && restart !== running.restart) { if (!restart && match.phase === 'playing') restarts.push(readOff(simulation, running)); running = null; }
    if (!restart) return;
    running ??= startWatch(simulation);
    follow(simulation, running);
  } };
}

// Once he has begun nobody waits for anything any more.
function follow(simulation, running) {
  const { ball: { restart: { stage } }, time } = simulation;
  if (stage === 'runup' || stage === 'ready') running.begins ??= time;
  if (running.begins != null) return;
  if (isInPlace(simulation)) running.inPlace ??= time;
  if (isSomebodyTooNear(simulation)) running.isClear = time + clock.stepSeconds;
}

function startWatch(simulation) {
  const { ball: { restart }, time } = simulation, taker = takerOf(simulation);
  return { restart, since: time, kind: restart.kind, teamId: restart.teamId, comesFrom: taker ? metres(taker.position, restart.position) : null, inPlace: null, begins: null, isClear: time, isDangerous: isDangerous(simulation) };
}

const takerOf = ({ teams, ball: { restart } }) => teams.flatMap(({ players }) => players).find(({ id }) => id === restart.takerId);

function isInPlace(simulation) {
  const { ball: { restart } } = simulation, taker = takerOf(simulation), place = taker && (restart.delivery?.target ? taker.target : restart.position);
  return !!taker && metres(taker.position, place) <= restartPositionTolerance && Math.hypot(taker.velocity.x, taker.velocity.y) <= kickoffReadySpeed;
}

function isSomebodyTooNear({ teams, ball: { restart: { kind, teamId, takerId, position } } }) {
  if (kind === 'penalty') return outfieldOf(teams).some(player => player.id !== takerId && (metres(player.position, position) < restartDistance || isInArea(player.position)));
  const least = kind === 'throwIn' ? throwOpponentDistance : restartDistance;
  return teams.find(({ id }) => id !== teamId).players.some(player => !player.sentOff && metres(player.position, position) < least);
}

const outfieldOf = teams => teams.flatMap(({ players }) => players).filter(({ slot, sentOff }) => slot !== 'GK' && !sentOff);
const isInArea = ({ x, y }) => Math.abs(x) > length / 2 - penaltyDepth && Math.abs(y) < penaltyWidth / 2;

// A free kick from which a goal may come straight away: everybody wants to see that one set up.
const DANGEROUS_METRES = 32;
function isDangerous({ teams, ball: { restart } }) {
  const { direction } = teams.find(({ id }) => id === restart.teamId);
  return restart.kind === 'freeKick' && Math.hypot(direction * length / 2 - restart.position.x, restart.position.y) <= DANGEROUS_METRES;
}

function readOff({ time }, { since, kind, teamId, comesFrom, inPlace, begins, isClear, isDangerous }) {
  const seconds = at => at == null ? null : Number((at - since).toFixed(1));
  return { kind: kind === 'freeKick' && isDangerous ? 'freeKick near their goal' : kind, teamId, comesFrom, inPlace: seconds(inPlace), isClear: seconds(isClear), begins: seconds(begins ?? time), inPlay: seconds(time) };
}

module.exports = { restartWatch };
