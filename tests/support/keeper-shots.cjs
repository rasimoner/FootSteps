const { strikeFixture } = require('./strike.cjs');

const GOAL_LINE = 52.5, GRAVITY = 9.81;

/* An opponent with the ball before a keeper of a career match, and nobody else near. `side` is the team that shoots. The keeper stands
   `out` metres from his line and has done so for a while, unless he `runs` at some speed along it. */
function facingKeeper(options) {
  const { side, metres, aside, runs, ...stands } = { side: 0, metres: 16, aside: 0, out: 1.2, keeperY: 0, runs: 0, ...options }, forward = side ? -1 : 1;
  const fixture = strikeFixture({ side, position: { x: forward * (GOAL_LINE - metres), y: aside }, heading: headingOf(forward) });
  const keeper = fixture.simulation.teams[1 - side].players.find(({ slot }) => slot === 'GK'), position = { x: forward * (GOAL_LINE - stands.out), y: stands.keeperY };
  Object.assign(keeper, { position, target: { ...position }, velocity: { x: 0, y: runs }, heading: headingOf(-forward) });
  Object.assign(keeper.keeper, runs ? { setSeconds: 0, mode: 'positioning' } : { setSeconds: 1, mode: 'set' });
  fixture.simulation.automaticPasses = false;
  return { ...fixture, keeper, forward };
}

const headingOf = direction => direction > 0 ? 0 : Math.PI;

/* He shoots, and the ball goes where the test wants it: over the line `y` from the middle of the goal and so high, after `seconds`. */
function shootTo({ api, simulation, forward }, { y, height = 0, seconds = 0.6, penalty = false }) {
  api.requestSimulationShot(simulation);
  const { ball } = simulation;
  if (penalty) ball.shot.penalty = simulation.events[ball.shot.eventIndex].penalty = true;
  ball.velocity = { x: (forward * GOAL_LINE - ball.position.x) / seconds, y: (y - ball.position.y) / seconds };
  ball.verticalVelocity = (height - ball.height + GRAVITY * seconds ** 2 / 2) / seconds;
  ball.spin = 0;
  const shot = simulation.events[ball.shot.eventIndex];
  delete shot.keeper;
  api.armSimulationKeepers(simulation);
  return shot;
}

// Until the keeper has saved it, or it has gone past him.
function playShot(fixture, steps = 15) {
  const { api, simulation } = fixture, from = simulation.events.length;
  for (let step = 0; step < steps; step++) {
    api.stepSimulation(simulation);
    const event = simulation.events.slice(from).find(({ type }) => type === 'save' || type === 'goal');
    if (event) return event;
  }
  return null;
}

module.exports = { facingKeeper, shootTo, playShot };
