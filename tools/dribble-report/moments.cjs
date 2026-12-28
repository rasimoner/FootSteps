const { playFirstHalf } = require('../body-report/career-half.cjs');

const BETWEEN_MOMENTS_SECONDS = 2, ON_ITS_WAY_SECONDS = 0.15;
const metres = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);
const usersTeam = ({ teams }) => teams.find(({ id }) => id === 'user'), theOthers = ({ teams }) => teams.find(({ id }) => id !== 'user');
const isPlayedOn = ({ match, ball }) => match.phase === 'playing' && !ball.restart && ball.heldBy == null;

/* The moments of a first half from which the report has the player play on, each as a save of the match. `holding` finds the user's man
   on the ball, `coming` the one a pass has just been sent to. */
const MEN = {
  holding(simulation) {
    const { ball } = simulation;
    if (!isPlayedOn(simulation) || ball.strike || ball.control || ball.carry?.skill) return null;
    return fieldPlayer(simulation, ball.ownerId ?? ball.carry?.playerId);
  },
  coming(simulation) {
    const { flight, height } = simulation.ball;
    if (!isPlayedOn(simulation) || !flight || flight.cross || flight.lofted || height > 0 || simulation.time < flight.launchTick * 0.1 + ON_ITS_WAY_SECONDS) return null;
    return fieldPlayer(simulation, flight.toId);
  },
};

function fieldPlayer(simulation, id) {
  const man = usersTeam(simulation).players.find(player => player.id === id);
  return man && man.slot !== 'GK' ? man : null;
}

function momentsOf({ fixture, view }) {
  const moments = { holding: [], coming: [] };
  playFirstHalf({ fixture, view }, (simulation, api) => {
    for (const [kind, manOf] of Object.entries(MEN)) {
      const last = moments[kind].at(-1);
      if (simulation.time < (last?.time ?? -Infinity) + BETWEEN_MOMENTS_SECONDS || !manOf(simulation)) continue;
      moments[kind].push({ time: Number(simulation.time.toFixed(1)), checkpoint: JSON.stringify(api.snapshotSimulation(simulation)) });
    }
  });
  return moments;
}

const nearestOpponent = (simulation, { position }) => Math.min(...theOthers(simulation).players.filter(({ sentOff }) => !sentOff).map(other => metres(other.position, position)));

module.exports = { momentsOf, MEN, usersTeam, theOthers, nearestOpponent, metres };
