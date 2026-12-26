const { loadGame } = require('./game.cjs');

const STEP_SECONDS = 0.1, FAR_AWAY = { x: -30, y: -24 };

/* A career match with only the men of the scene near each other; the others stand far off and decide nothing. */
function createBodyDuel() {
  const { api, run } = loadGame({ quiet: true });
  run("S=fresh();init();S.matchSalt=73;startMatch();setMatchView('3d');");
  const simulation = api.M.simulation;
  for (let tick = 0; tick < 30; tick++) api.advanceExperimentalPlayback(STEP_SECONDS, { maxSteps: 1 });
  for (const [side, team] of simulation.teams.entries()) team.players.forEach((player, index) => stand(player, { x: FAR_AWAY.x + side * 60, y: FAR_AWAY.y + index * 4 }));
  return { api, simulation, home: simulation.teams[0].players.slice(-3), away: simulation.teams[1].players.slice(-3) };
}

function stand(player, position) {
  Object.assign(player, { position: { ...position }, velocity: { x: 0, y: 0 }, target: { ...position }, motionMode: null, push: undefined, nextDecisionTick: Infinity });
  Object.assign(player.duel, { nextPlanTick: Infinity, nextTackleTick: Infinity });
}

function running(player, { from, to, speed, strength, weight }) {
  stand(player, from);
  const heading = Math.atan2(to.y - from.y, to.x - from.x);
  Object.assign(player, { target: { ...to }, heading, gait: 'sprint', velocity: { x: Math.cos(heading) * speed, y: Math.sin(heading) * speed } });
  if (strength) player.attributes.strength = strength;
  if (weight) player.weight = weight;
}

const between = (left, right) => Math.hypot(left.position.x - right.position.x, left.position.y - right.position.y);

/* Everybody takes his steps and nothing else happens. Tells how near these two came, sampled along each step, and the
   longest way one of them made in a single step. */
function runInto(api, simulation, { men, seconds }) {
  const [left, right] = men;
  let nearest = Infinity, longestStep = 0;
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) {
    const before = men.map(({ position }) => ({ ...position }));
    simulation.tick++;
    for (const team of simulation.teams) for (const player of team.players) api.integrateSimPlayer(player, null);
    api.separateSimulationBodies(simulation);
    men.forEach((player, index) => { longestStep = Math.max(longestStep, Math.hypot(player.position.x - before[index].x, player.position.y - before[index].y)); });
    for (let share = 0; share <= 1; share += 0.1) nearest = Math.min(nearest, Math.hypot(...['x', 'y'].map(axis => before[0][axis] + (left.position[axis] - before[0][axis]) * share - before[1][axis] - (right.position[axis] - before[1][axis]) * share)));
  }
  return { nearest, longestStep };
}

module.exports = { createBodyDuel, stand, running, between, runInto, STEP_SECONDS };
