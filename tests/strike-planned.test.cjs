const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLab, plain } = require('./support/lab.cjs');
const { strikeFixture, placeReceiver } = require('./support/strike.cjs');

const SEEDS = [9, 10, 11, 12, 13, 14, 15, 16], WASTED_SHARE = { free: 0.08, pressed: 0.2 };

/* Every wind-up of a half both teams play by themselves, and what became of it: struck, taken away from him, or let
   down although he still had the ball. An injury ends it, as nobody is there to bring on a substitute. */
function windUpsOfHalf(seed) {
  const { api } = loadLab(), simulation = api.createSimulation({ ...api.createLabScenario({ seed }), durationSeconds: 420, workload: true }), windUps = [];
  let drawn = null;
  while (isPlayedOn(simulation)) {
    const since = simulation.events.length;
    api.stepSimulation(simulation);
    const { strike } = simulation.ball;
    if (drawn && !(strike?.beganAt === drawn.beganAt && strike.playerId === drawn.playerId)) {
      windUps.push({ ...drawn, end: endOf(simulation, drawn, since), decision: simulation.ownerDecision.selected });
      drawn = null;
    }
    if (strike) drawn ??= { playerId: strike.playerId, beganAt: strike.beganAt, isPressed: isPressed(simulation) };
  }
  return windUps;
}

const isPressed = ({ defending: { standing } }) => standing?.pressedSinceTick != null;
const isPlayedOn = ({ match, referee }) => match.phase !== 'half' && referee.stoppage?.kind !== 'injury';

function endOf({ events, ball, referee, match }, { playerId }, since) {
  if ([...events].slice(since).some(event => event.strike && event.fromId === playerId)) return 'struck';
  const kept = (ball.ownerId ?? ball.carry?.playerId) === playerId && !referee.stoppage && match.phase === 'playing';
  return kept ? 'let down' : 'taken';
}

test('both teams raise the leg for a ball they strike, not to put it down again', () => {
  const windUps = SEEDS.flatMap(windUpsOfHalf), wasted = windUps.filter(({ end }) => end === 'let down');
  assert.ok(windUps.length > 60, `${windUps.length} wind-ups`);
  // An opponent at his back steps into the lane more often than one who has to run there, and the others already stand where a pass would go.
  for (const [who, share] of Object.entries(WASTED_SHARE)) {
    const ofThem = ({ isPressed }) => isPressed === (who === 'pressed'), drawn = windUps.filter(ofThem).length, letDown = wasted.filter(ofThem).length;
    assert.ok(letDown <= drawn * share, `${who}: ${letDown} of ${drawn} wind-ups were put down again`);
  }
  // Whoever puts it down has chosen to run with the ball or to shield it.
  assert.deepEqual(wasted.filter(({ decision }) => ['pass', 'shot'].includes(decision)), []);
});

/* He has looked up long enough and wants to pass eight metres ahead. An opponent stands five metres beside that lane, or
   runs into it at `closing` metres a second. Points are given the way his team attacks. */
function plannedPass({ side, closing = 0 }) {
  const fixture = strikeFixture({ side, heading: side ? Math.PI : 0 }), { api, simulation, team: { direction } } = fixture;
  const point = (x, y) => ({ x: x * direction, y: y * direction }), opponent = simulation.teams[1 - side].players[6];
  const receiver = placeReceiver(fixture, { bearing: 0, distance: 8 }), spare = placeReceiver(fixture, { bearing: -1.2, distance: 12, index: 6 });
  Object.assign(opponent, { position: point(5, 5), velocity: point(0, -closing), target: point(5, 5), heading: -direction * Math.PI / 2 });
  simulation.ball.ownerSinceTick = simulation.tick - 20;
  simulation.ownerDecision.selected = 'pass';
  const selected = plain(api.evaluateSimulationPass(simulation, { toId: receiver.id, target: { ...receiver.position } }));
  assert.ok(selected.safe && selected.reachable, 'the lane is open now');
  Object.assign(simulation.passing, { selected, nextEvaluationTick: Infinity });
  return { ...fixture, spare, blockLane: () => Object.assign(opponent, { position: point(4, 0.5), velocity: point(0, 0), target: point(4, 0.5) }) };
}

for (const side of [0, 1]) {
  test(`team ${side}: the leg goes up for an open lane and stays down for one that will have closed by the contact`, () => {
    for (const [closing, raised] of [[0, true], [5, false]]) {
      const { api, simulation, carrier } = plannedPass({ side, closing });
      api.stepSimulation(simulation);
      assert.equal(simulation.ball.strike?.playerId, raised ? carrier.id : undefined);
    }
  });

  test(`team ${side}: a lane that closes under the raised leg sends the same swing to another man`, () => {
    const { api, simulation, carrier, spare, blockLane } = plannedPass({ side });
    api.stepSimulation(simulation);
    const { beganAt } = simulation.ball.strike;
    blockLane();
    for (let step = 0; step < 6 && simulation.ball.strike; step++) api.stepSimulation(simulation);
    const { fromId, toId, strike } = simulation.events.findLast(event => event.strike);
    assert.deepEqual([fromId, toId, strike.beganAt], [carrier.id, spare.id, beganAt], 'one wind-up, one strike');
  });
}
