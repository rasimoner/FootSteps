const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { pitch } = require('../src/data/match-sim.json');

/* The man who takes a corner, and the flag that stands right behind the ball. */

const FLAG = { x: pitch.length / 2, y: pitch.width / 2 }, BODY_METRES = 0.5, FARTHEST_OUT_METRES = 1.5;

function cornerTo({ direction, side, teamId = 'opponent' }) {
  const { api, run } = loadGame({ quiet: true });
  run('S=fresh();init();startMatch();setMatchView("3d")');
  const { simulation } = api.M, { match, teams } = simulation;
  Object.assign(match, { phase: 'playing', restart: null });
  for (const team of teams) team.direction = team.id === teamId ? direction : -direction;
  const taker = teams.find(({ id }) => id === teamId).players.find(({ slot }) => slot !== 'GK');
  taker.position = { x: 44 * direction, y: 24 * side };
  api.beginSimulationRestart(simulation, { kind: 'corner', teamId, position: { x: FLAG.x * direction, y: FLAG.y * side }, taker });
  return { api, simulation, taker, flag: { x: FLAG.x * direction, y: FLAG.y * side } };
}

const metresApart = (one, other) => Math.hypot(one.x - other.x, one.y - other.y);
const metresOut = ({ x, y }) => Math.max(Math.abs(x) - FLAG.x, Math.abs(y) - FLAG.y);

function takeIt({ api, simulation }, watch) {
  for (let step = 0; step < 1500 && simulation.ball.restart; step++) { api.stepSimulation(simulation); watch(simulation.ball.restart); }
  assert.equal(simulation.ball.restart, null, 'the corner is taken');
}

for (const direction of [-1, 1]) for (const side of [-1, 1]) {
  test(`attack ${direction}, side ${side}: he takes the corner past the flag, never through it`, () => {
    const scene = cornerTo({ direction, side }), { taker, flag, simulation } = scene, near = [];
    let start = null;
    takeIt(scene, restart => {
      near.push(metresApart(taker.position, flag));
      if (restart?.stage === 'runup') start ??= { ...taker.position };
    });
    assert.ok(Math.min(...near) > BODY_METRES, `he comes within ${Math.min(...near).toFixed(2)} m of the flag`);
    assert.ok(metresApart(start, simulation.events.findLast(({ type }) => type === 'corner').fromPos) > 0.9, 'he takes a run at it');
    assert.ok(near.length < 1500);
  });
}

test('he steps out over the touchline for it and is soon back; nobody else leaves the pitch', () => {
  const scene = cornerTo({ direction: 1, side: -1 }), { api, simulation, taker } = scene, players = simulation.teams.flatMap(team => team.players);
  let farthest = 0;
  takeIt(scene, () => {
    farthest = Math.max(farthest, metresOut(taker.position));
    for (const player of players) if (player !== taker) assert.ok(metresOut(player.position) <= 1e-6, player.id);
  });
  assert.ok(farthest > 0.3 && farthest < FARTHEST_OUT_METRES, `${farthest.toFixed(2)} m out`);
  for (let step = 0; step < 90; step++) api.stepSimulation(simulation);
  assert.ok(metresOut(taker.position) <= 1e-6, 'back on the pitch');
});

test('a match saved while he stands outside goes on just the same', () => {
  const scene = cornerTo({ direction: 1, side: 1 }), { api, simulation, taker } = scene;
  for (let step = 0; step < 1500 && metresOut(taker.position) < 0.3; step++) api.stepSimulation(simulation);
  const { api: other } = loadGame({ quiet: true }), restored = other.restoreSimulation(other.snapshotSimulation(simulation));
  for (let step = 0; step < 60; step++) { api.stepSimulation(simulation); other.stepSimulation(restored); }
  assert.equal(JSON.stringify(restored.teams.map(({ players }) => players.map(({ position }) => position))), JSON.stringify(simulation.teams.map(({ players }) => players.map(({ position }) => position))));
});
