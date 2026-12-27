const { strikeFixture, manualControl } = require('./strike.cjs');

const bearing = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const metresBetween = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);

const CHASER = { x: 4, y: 0 };

/* One man stands on the ball in midfield, and as many opponents as `rivals` names come at him. `stick` says whether the user
   leads him with an idle stick or his team plays him; then he shields the ball for as long as he has it. */
function standingDuel(options) {
  const { rivals, stick, side, seed, skills, rivalSkills } = { rivals: [CHASER], stick: true, side: 0, skills: {}, rivalSkills: {}, ...options };
  const fixture = strikeFixture({ side, heading: 0 }), { api, simulation, carrier } = fixture;
  const pressers = rivals.map((position, index) => Object.assign(simulation.teams[1 - side].players[5 + index], { position: { ...position }, target: { ...position } }));
  Object.assign(carrier.attributes, skills);
  for (const presser of pressers) Object.assign(presser.attributes, rivalSkills);
  simulation.automaticPasses = stick;
  if (seed) reseed(api, simulation, seed);
  return { ...fixture, pressers, control: stick ? manualControl(fixture, {}) : undefined };
}

function reseed(api, simulation, seed) {
  simulation.rngState = seed;
  api.invalidateSimulationRuntime(simulation);
}

/* Plays until somebody else has the ball or the referee stops it. `track` tells for each step how far round the man the
   opponents and the ball are. */
function playOut({ api, simulation, carrier, pressers, control }, seconds) {
  const track = [], from = simulation.events.length;
  for (let step = 0; step < seconds * 10 && holds(simulation, carrier); step++) {
    api.stepSimulation(simulation, undefined, control);
    if (simulation.ball.ownerId === carrier.id) track.push(describe({ simulation, carrier, pressers }));
  }
  return { track, events: simulation.events.slice(from), seconds: track.length / 10, held: holds(simulation, carrier) };
}

const holds = ({ ball, referee }, { id }) => ball.ownerId === id && !referee.stoppage;

function describe({ simulation, carrier, pressers }) {
  const ballBearing = bearing(carrier.position, simulation.ball.position);
  return { ballBearing, ballMetres: metresBetween(carrier.position, simulation.ball.position), heading: carrier.heading, mode: carrier.motionMode,
    pressers: pressers.map(({ position, duel }) => ({ metres: metresBetween(position, carrier.position), fromBall: turnBetween(ballBearing, bearing(carrier.position, position)), tackles: !!duel.tackle })) };
}


module.exports = { standingDuel, reseed, playOut, turnBetween, metresBetween };
