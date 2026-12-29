const test = require('node:test');
const assert = require('node:assert/strict');
const { handInDefence, strew } = require('./support/hand-in-defence.cjs');

const HELP = { help: true }, metres = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);

/* A rival on the ball with the player's man goal-side of him, one team-mate not far off and the back line behind them. */
function twoOnOne(options) {
  const scene = handInDefence({ ball: [38, 4], slot: 'LCM', ...options });
  strew(scene, ['LCM', 'RCM', 'LCB', 'RCB']);
  scene.place(scene.by('LCM'), scene.at(33, 4)); scene.place(scene.by('RCM'), scene.at(36, 14)); scene.place(scene.by('LCB'), scene.at(16, -5)); scene.place(scene.by('RCB'), scene.at(16, 7));
  return scene;
}

test('a held change button sends the best team-mate to the ball, and the player keeps his own man', () => {
  const { hold, by, carrier, session, inHand } = twoOnOne(), helper = by('RCM'), before = metres(helper.position, carrier.position);
  hold(HELP, 12);
  assert.equal(inHand().slot, 'LCM');
  assert.equal(session.helperId, helper.id);
  assert.equal(helper.role, 'press');
  assert.ok(metres(helper.position, carrier.position) < before - 3, `${before} -> ${metres(helper.position, carrier.position)} m`);
});

test('the player steers his own man meanwhile, and with the thumb off he stays goal-side behind the helper', () => {
  const steered = twoOnOne(), before = steered.man.position.y;
  steered.hold({ ...HELP, x: 0, y: -1 }, 10);
  assert.ok(steered.man.position.y < before - 1, `${before} -> ${steered.man.position.y}`);
  const { hold, man, metresOf, carrier } = twoOnOne();
  hold(HELP, 12);
  const goalSide = metresOf(carrier.position) - metresOf(man.position);
  assert.ok(goalSide > 3, `${goalSide} m behind the ball`);
});

test('the man who has been called goes for the ball once it lies free before him and he has had the time to see it, not from behind', () => {
  const goesAfter = metresAhead => {
    const { api, simulation, by, place, at, carrier } = twoOnOne(), helper = by('RCM'), { tick } = simulation;
    Object.assign(place(carrier, at(38, 4)), { heading: Math.PI });
    api.placeSimulationBall(simulation, { teamId: carrier.teamId, ownerId: carrier.id, position: at(37.5, 4) });
    place(helper, at(38 - metresAhead, 4));
    simulation.defending.called = { playerId: helper.id };
    for (simulation.tick = tick; simulation.tick < tick + 10; simulation.tick++) if (api.calledManGoesForBall(simulation, helper)) return simulation.tick - tick - helper.limits.reactionTicks;
    return null;
  };
  assert.equal(goesAfter(1.2), 0);
  assert.equal(goesAfter(-1.2), null);
});

test('let go, the helper stops pressing and goes back to his place', () => {
  const { hold, by, session, simulation } = twoOnOne(), helper = by('RCM');
  hold(HELP, 5);
  hold({}, 2);
  assert.equal(session.helperId, null);
  assert.equal(simulation.defending.called, undefined);
  assert.notEqual(helper.role, 'press');
});

test('one of the back four comes only if nobody else is there, and never the keeper', () => {
  const { hold, session, place, by, at, team } = twoOnOne();
  place(by('RCM'), at(80, 30));
  hold(HELP, 2);
  assert.ok(['LCB', 'RCB'].includes(team.players.find(({ id }) => id === session.helperId).slot));
});

test('nobody stays called once the player has given the match out of his hand', () => {
  const { hold, api, simulation, by } = twoOnOne();
  hold(HELP, 2);
  assert.equal(simulation.defending.called.playerId, by('RCM').id);
  api.stepSimulation(simulation);
  assert.equal(simulation.defending.called, undefined);
});
