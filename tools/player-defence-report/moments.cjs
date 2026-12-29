const { playFirstHalf } = require('../body-report/career-half.cjs');
const { metres, theOthers, usersTeam } = require('../dribble-report/moments.cjs');

const BETWEEN_MOMENTS_SECONDS = 4;
const holderId = ({ ball }) => ball.ownerId ?? ball.carry?.playerId;
const onHisFeet = ({ slot, sentOff, duel }) => slot !== 'GK' && !sentOff && duel.state !== 'grounded';

// The opponent's field player with the ball in open play.
function theirCarrier(simulation) {
  const { match, ball, referee } = simulation;
  if (match.phase !== 'playing' || ball.restart || ball.heldBy != null || referee.stoppage) return null;
  const man = theOthers(simulation).players.find(({ id }) => id === holderId(simulation));
  return man && man.slot !== 'GK' ? man : null;
}

// The moments of a first half in which the opponent has the ball, each as a save of the match.
function theirMoments({ fixture, view }) {
  const moments = [];
  playFirstHalf({ fixture, view }, (simulation, api) => {
    if (simulation.time < (moments.at(-1)?.time ?? -Infinity) + BETWEEN_MOMENTS_SECONDS || !theirCarrier(simulation)) return;
    moments.push({ time: Number(simulation.time.toFixed(1)), checkpoint: JSON.stringify(api.snapshotSimulation(simulation)) });
  });
  return moments;
}

module.exports = { theirMoments, theirCarrier, holderId, onHisFeet, metres, usersTeam, theOthers };
