const { refereeing: { restartPositionTolerance }, match: { kickoffReadySpeed }, pitch: { length } } = require('../../src/data/match-sim.json');
const { metres } = require('../dribble-report/moments.cjs');

/* Times one restart after the other of a match that goes on step by step: how long until the taker is at the ball, and until it is in play. */
function restartWatch() {
  const restarts = [];
  let running = null;
  return { restarts, watch(simulation) {
    const { ball: { restart }, match, time } = simulation;
    if (running && restart !== running.restart) { if (!restart && match.phase === 'playing') restarts.push(readOff(simulation, running)); running = null; }
    if (!restart) return;
    running ??= startWatch(simulation);
    if (running.inPlace == null && isInPlace(simulation)) running.inPlace = time;
  } };
}

function startWatch(simulation) {
  const { ball: { restart }, time } = simulation, taker = takerOf(simulation);
  return { restart, since: time, kind: restart.kind, teamId: restart.teamId, comesFrom: taker ? metres(taker.position, restart.position) : null, inPlace: null, isDangerous: isDangerous(simulation) };
}

const takerOf = ({ teams, ball: { restart } }) => teams.flatMap(({ players }) => players).find(({ id }) => id === restart.takerId);

function isInPlace(simulation) {
  const { ball: { restart } } = simulation, taker = takerOf(simulation), place = taker && (restart.delivery?.target ? taker.target : restart.position);
  return !!taker && metres(taker.position, place) <= restartPositionTolerance && Math.hypot(taker.velocity.x, taker.velocity.y) <= kickoffReadySpeed;
}

// A free kick from which a goal may come straight away: everybody wants to see that one set up.
const DANGEROUS_METRES = 32;
function isDangerous({ teams, ball: { restart } }) {
  const { direction } = teams.find(({ id }) => id === restart.teamId);
  return restart.kind === 'freeKick' && Math.hypot(direction * length / 2 - restart.position.x, restart.position.y) <= DANGEROUS_METRES;
}

function readOff({ time }, { since, kind, teamId, comesFrom, inPlace, isDangerous }) {
  const seconds = at => at == null ? null : Number((at - since).toFixed(1));
  return { kind: kind === 'freeKick' && isDangerous ? 'freeKick near their goal' : kind, teamId, comesFrom, inPlace: seconds(inPlace), inPlay: seconds(time) };
}

module.exports = { restartWatch };
