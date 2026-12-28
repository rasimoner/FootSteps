const { pitch } = require('../../src/data/match-sim.json');

const metres = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);
const onThePitch = ({ players }) => players.filter(({ slot, sentOff }) => slot !== 'GK' && !sentOff);
const carrierId = ({ ball }) => ball.ownerId ?? ball.carry?.playerId;

// A team defends while the other one has the ball in open play.
function defendingTeam(simulation) {
  const { ball, match, teams, referee } = simulation;
  const isOpenPlay = match.phase === 'playing' && !ball.restart && ball.heldBy == null && !referee.stoppage && !ball.shot;
  return isOpenPlay ? teams.find(({ id }) => id !== ball.teamId) : null;
}

// How far from the goal he defends a place is: 0 on the goal line, half the pitch at the halfway line.
const depthOf = ({ x }, { direction }) => pitch.length / 2 + x * direction;
const placeAt = (depth, y, { direction }) => ({ x: (depth - pitch.length / 2) * direction, y });

function isInTheBox({ position }, team) {
  return depthOf(position, team) <= pitch.penaltyDepth && Math.abs(position.y) <= pitch.penaltyWidth / 2;
}

module.exports = { metres, onThePitch, carrierId, defendingTeam, depthOf, placeAt, isInTheBox };
