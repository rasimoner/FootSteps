const test = require('node:test');
const assert = require('node:assert/strict');
const { strikeFixture, manualControl } = require('./support/strike.cjs');

/* A player runs with the ball at his own goal, past the keeper who stands in his way. The keeper has no business with
   that ball until the runner has lost it. */
const GOAL_LINE = 52.5, RUNNER_METRES = 12, KEEPER_METRES = 7, STEPS = 40;

function runAtOwnGoal({ side, ...input }) {
  const forward = side ? -1 : 1, metres = out => forward * (out - GOAL_LINE);
  const fixture = strikeFixture({ side, position: { x: metres(RUNNER_METRES), y: 0 }, heading: forward > 0 ? Math.PI : 0, speed: 3 });
  const keeper = fixture.team.players.find(player => player.slot === 'GK');
  const standInTheWay = () => Object.assign(keeper, { position: { x: metres(KEEPER_METRES), y: 0.2 }, velocity: { x: 0, y: 0 } });
  return { ...fixture, ...input, keeper, forward, standInTheWay, goal: { x: metres(1), y: 0 } };
}

// The player steers him with the stick; otherwise his own decision to run there is held.
function step(run) {
  const { api, simulation, manual, forward, goal, standInTheWay } = run;
  standInTheWay();
  if (manual) return api.stepSimulation(simulation, undefined, manualControl(run, { stick: { x: -forward, y: 0, strength: 1 } }));
  Object.assign(simulation.ownerDecision, { selected: 'dribble', dribble: { ...simulation.ownerDecision.dribble, target: goal } });
  simulation.passing.nextEvaluationTick = Infinity;
  api.stepSimulation(simulation);
}

const claims = ({ simulation }) => simulation.events.filter(event => event.type === 'keeperClaim');
const RUNS = { 'the player': { side: 0, manual: true }, 'the user\'s team': { side: 0 }, 'the opponent': { side: 1 } };

for (const [name, input] of Object.entries(RUNS)) test(`${name} runs past his own keeper with the ball and keeps it`, () => {
  const run = runAtOwnGoal(input), { simulation, carrier, keeper, forward } = run;
  for (let count = 0; count < STEPS && (carrier.position.x - keeper.position.x) * forward > -1; count++) step(run);
  assert.ok((carrier.position.x - keeper.position.x) * forward <= -1, 'he gets past the keeper');
  assert.equal(claims(run).length, 0);
  assert.equal(simulation.ball.ownerId ?? simulation.ball.carry?.playerId, carrier.id);
});

const LOST = {
  'is on the ground': ({ carrier, simulation }) => Object.assign(carrier.duel, { state: 'grounded', recoverTick: simulation.tick + 30 }),
  'has let it run too far away': ({ carrier, forward }) => { carrier.position.x += forward * 5; },
};
for (const [name, lose] of Object.entries(LOST)) test(`the keeper takes the ball of a team-mate who ${name}`, () => {
  const run = runAtOwnGoal({ side: 0 }), { simulation, keeper } = run;
  while (!(simulation.ball.carry && simulation.ball.ownerId == null)) step(run);
  lose(run);
  simulation.ball.position = { x: keeper.position.x, y: keeper.position.y };
  simulation.ball.velocity = { x: 0, y: 0 };
  step(run);
  assert.equal(simulation.ball.heldBy, keeper.id);
});

test('the keeper still takes the ball off an opponent who runs at him', () => {
  const run = runAtOwnGoal({ side: 0 }), { simulation, keeper } = run;
  const [, opponents] = simulation.teams, keeperThere = opponents.players.find(player => player.slot === 'GK');
  while (!(simulation.ball.carry && simulation.ball.ownerId == null)) step(run);
  keeper.position.y = 20;
  Object.assign(keeperThere, { position: { ...simulation.ball.position }, velocity: { x: 0, y: 0 } });
  run.standInTheWay = () => {};
  step(run);
  assert.notEqual(simulation.ball.carry?.playerId, run.carrier.id);
  assert.equal(simulation.ball.ownerId ?? simulation.ball.heldBy, keeperThere.id);
});
