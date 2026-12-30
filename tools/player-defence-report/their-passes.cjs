const { clock, ball: { controlRadius } } = require('../../src/data/match-sim.json');
const { takeHand } = require('../dribble-report/hand.cjs');
const { holderId, metres, onHisFeet, theOthers, usersTeam } = require('./moments.cjs');
const { selectedOf, towardsBall } = require('./habits.cjs');

const WATCHED_SECONDS = 8, SOON_SECONDS = 0.3, LOOKS_AHEAD_SECONDS = 4, LOOK_SECONDS = 0.1, AS_GOOD_SECONDS = 0.25, FAR_METRES = 5, SEES_AFTER_SECONDS = 0.4, WRONG_WAY_SPEED = 0.7;

/* The thumb pushes the stick at the ball while they pass it around. Who is in the player's hand a moment after every pass, and who would be the
   best one to have: the first to be at the ball on its way, or where it is going. */
function passesFrom({ api }, { checkpoint }) {
  const hand = takeHand({ api }, checkpoint), { simulation } = hand, thumb = slowThumb(hand), flights = [];
  let seen = simulation.events.length;
  for (let step = 0; step < WATCHED_SECONDS / clock.stepSeconds && simulation.match.phase === 'playing' && !simulation.ball.restart; step++) {
    const before = hand.session.selectedId;
    hand.step(thumb());
    for (const event of simulation.events.slice(seen)) if (isTheirs(simulation, event)) flights.push({ before, at: simulation.time, ranking: rankingFor(api, simulation) });
    seen = simulation.events.length;
    for (const flight of flights) follow(hand, flight);
  }
  return flights.flatMap(({ read }) => read ?? []);
}

// The thumb leads the man it has to the ball. When another one is in its place it goes on the old way for as long as it takes somebody to see that.
function slowThumb(hand) {
  let id = hand.session.selectedId, stick = null, changedAt = -Infinity;
  return () => {
    if (hand.session.selectedId !== id) { id = hand.session.selectedId; changedAt = hand.simulation.time; }
    if (hand.simulation.time - changedAt >= SEES_AFTER_SECONDS) stick = towardsBall(hand);
    return stick;
  };
}

// Who is in hand is read a moment after the pass, how far he is from the play once the pass has come to somebody.
function follow(hand, flight) {
  const { simulation } = hand;
  if (!flight.read && simulation.time >= flight.at + SOON_SECONDS - clock.epsilon) flight.read = readFlight(hand, flight);
  if (flight.read && !simulation.ball.flight) flight.read.isFar ??= hasNearerMate(hand);
}

const isTheirs = (simulation, { type, fromId }) => type === 'pass' && theOthers(simulation).players.some(({ id }) => id === fromId);

// Every one of ours with the seconds until he can be at the ball, the soonest first.
function rankingFor(api, simulation) {
  const { ball } = simulation, path = [];
  for (let seconds = 0; seconds <= LOOKS_AHEAD_SECONDS; seconds += LOOK_SECONDS) {
    const { position, height } = api.predictSimulationBall(ball, seconds);
    path.push({ seconds, position, height });
    if (ball.flight && metres(position, ball.flight.target) <= controlRadius) break;
  }
  return usersTeam(simulation).players.filter(onHisFeet).map(player => ({ id: player.id, seconds: secondsToBall(api, player, path) })).toSorted((left, right) => left.seconds - right.seconds);
}

function secondsToBall(api, player, path) {
  const meets = path.find(({ seconds, position, height }) => height < controlRadius && api.simulationOpponentArrival(player, position) <= seconds);
  return meets?.seconds ?? Math.max(path.at(-1).seconds, api.simulationOpponentArrival(player, path.at(-1).position));
}

function readFlight(hand, { before, ranking }) {
  const selected = hand.session.selectedId, hasIt = holderId(hand.simulation) === selected, secondsOf = id => ranking.find(row => row.id === id)?.seconds ?? Infinity;
  return { isBest: hasIt || secondsOf(selected) <= ranking[0].seconds + AS_GOOD_SECONDS, wasBest: secondsOf(before) <= ranking[0].seconds + AS_GOOD_SECONDS, hasChanged: selected !== before, goesWrong: selected !== before && speedTowards(selectedOf(hand), hand.simulation.ball) < -WRONG_WAY_SPEED, isFar: null };
}

// He runs away from where the ball is on its way to.
function speedTowards({ position, velocity }, { flight, position: at }) {
  const to = flight?.target ?? at, away = metres(position, to) || 1;
  return (velocity.x * (to.x - position.x) + velocity.y * (to.y - position.y)) / away;
}

// Once their pass has come to somebody.
function hasNearerMate(hand) {
  const { simulation } = hand, gap = ({ position }) => metres(position, simulation.ball.position), mates = usersTeam(simulation).players.filter(onHisFeet);
  return gap(selectedOf(hand)) - Math.min(...mates.map(gap)) > FAR_METRES;
}

module.exports = { passesFrom };
