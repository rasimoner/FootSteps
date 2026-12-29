const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');

const everybody = ({ teams }) => teams.flatMap(team => team.players);

function matchUntil(isReached, salt) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=${salt};startMatch();pauseLive()`);
  const { api } = game, { simulation } = api.M;
  simulation.paused = false;
  for (let step = 0; step < 1200 && !isReached(simulation); step++) api.stepSimulation(simulation);
  return isReached(simulation) ? game : null;
}

// Not every match has every moment.
const SALTS = [75, 76, 77, 78, 79];

// A career match at the first moment that `isReached`, saved there and opened again.
function savedAt(isReached) {
  const game = SALTS.map(salt => () => matchUntil(isReached, salt)).reduce((found, play) => found ?? play(), null);
  assert.ok(game, 'the moment comes');
  const { api } = game, { simulation } = api.M;
  game.run('save()');
  const reopened = loadGame({ quiet: true, storage: new Map(game.storage) });
  return { api, simulation, reopened, restored: reopened.api.M.simulation };
}

for (const [moment, isReached] of Object.entries({
  'a boot is on its way to the other team\'s ball': ({ ball }) => ball.taking,
  'one man pushes another': simulation => everybody(simulation).some(({ push }) => push?.lastTick === simulation.tick),
  'two men run shoulder to shoulder': ({ defending, tick }) => defending.shoulderRun?.sinceTick < tick,
  'a man has lost his balance': simulation => everybody(simulation).some(({ duel }) => duel.unsteady),
  'a man who stands on the ball is pressed': ({ defending }) => defending.standing?.pressedSinceTick != null,
})) test(`a career saved while ${moment} plays the same match when it is opened again`, () => {
  const { api, simulation, reopened, restored } = savedAt(isReached);
  assert.deepEqual(plain(restored.ball), plain(simulation.ball));
  for (let step = 0; step < 100; step++) { api.stepSimulation(simulation); reopened.api.stepSimulation(restored); }
  assert.deepEqual(plain(restored.teams), plain(simulation.teams));
  assert.deepEqual(plain(restored.ball), plain(simulation.ball));
});

test('a match left open in format 19, 20 or 21 goes on, with men of whom nobody knew the weight', () => {
  const { api } = loadGame({ quiet: true });
  for (const from of [19, 20, 21]) {
    const step = api.SAVE_MIGRATIONS.find(migration => migration.from === from), state = { schemaVersion: from, activeMatch: { kept: true } };
    assert.equal(step.to, from + 1);
    step.run(state);
    assert.deepEqual(plain(state.activeMatch), { kept: true });
  }
  const { simulation, api: { stepSimulation } } = savedAt(({ tick }) => tick > 20);
  for (const player of everybody(simulation)) delete player.weight;
  for (let count = 0; count < 200; count++) stepSimulation(simulation);
  assert.ok(everybody(simulation).every(({ position, velocity }) => [position.x, position.y, velocity.x, velocity.y].every(Number.isFinite)));
});
