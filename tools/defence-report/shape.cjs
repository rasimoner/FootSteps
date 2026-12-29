const { metres, onThePitch, carrierId, defendingTeam, depthOf, isInTheBox } = require('./moments.cjs');
const { pitch } = require('../../src/data/match-sim.json');

const BETWEEN_MOMENTS_SECONDS = 0.5, NEAR_BALL_METRES = 5;

/* How the defending team stands, every half second in which the ball is in its own half: the back line, the men in its box and who looks
   after them, and who is at the man with the ball. */
function shapeWatcher() {
  const moments = [];
  let nextAt = 0;
  return { moments, watch(simulation) {
    const team = defendingTeam(simulation);
    if (!team || simulation.time < nextAt || depthOf(simulation.ball.position, team) > pitch.length / 2) return;
    nextAt = simulation.time + BETWEEN_MOMENTS_SECONDS;
    moments.push(lookAt(simulation, team));
  } };
}

function lookAt(simulation, team) {
  const { ball, teams } = simulation, defenders = onThePitch(team), carrier = carrierId(simulation);
  const others = onThePitch(teams.find(({ id }) => id !== team.id)), nearestTo = place => Math.min(...defenders.map(({ position }) => metres(position, place)));
  const line = defenders.filter(player => player.line === 'defence'), holdingIt = line.filter(({ role }) => role !== 'press');
  return { time: simulation.time, defends: team.id, phase: team.phase, ballDepth: depthOf(ball.position, team), spread: spreadOf(line, team), spreadWithoutPresser: spreadOf(holdingIt, team),
    boxGaps: others.filter(player => player.id !== carrier && isInTheBox(player, team)).map(({ position }) => nearestTo(position)),
    ...(carrier == null ? { carrierGap: null, atTheBall: null, coverGap: null } : lookAtTheBall(ball, defenders, team)) };
}

function spreadOf(players, team) {
  const depths = players.map(({ position }) => depthOf(position, team));
  return Math.max(...depths) - Math.min(...depths);
}

function lookAtTheBall({ position: ball }, defenders, team) {
  const byDistance = defenders.map(({ position }) => ({ away: metres(position, ball), isGoalSide: depthOf(position, team) < depthOf(ball, team) })).toSorted((left, right) => left.away - right.away);
  return { carrierGap: byDistance[0].away, atTheBall: byDistance.filter(({ away }) => away < NEAR_BALL_METRES).length,
    coverGap: byDistance.slice(1).find(({ isGoalSide }) => isGoalSide)?.away ?? null };
}

module.exports = { shapeWatcher };
