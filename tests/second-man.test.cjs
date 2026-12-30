const test = require('node:test');
const assert = require('node:assert/strict');
const { handInDefence, strew, rivalPasses } = require('./support/hand-in-defence.cjs');

const PRESS = { togglesHelp: true }, metres = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);

/* A rival on the ball with the player's man goal-side of him, one team-mate not far off and the back line behind them. */
function twoOnOne(options) {
  const scene = handInDefence({ ball: [38, 4], slot: 'LCM', ...options });
  strew(scene, ['LCM', 'RCM', 'LCB', 'RCB']);
  scene.place(scene.by('LCM'), scene.at(33, 4)); scene.place(scene.by('RCM'), scene.at(36, 14)); scene.place(scene.by('LCB'), scene.at(16, -5)); scene.place(scene.by('RCB'), scene.at(16, 7));
  return scene;
}

// One press of the button, and then so many steps with the thumb as given.
function call(scene, steps, thumb = {}) {
  scene.hold({ ...PRESS, ...thumb });
  scene.hold(thumb, steps - 1);
}

test('one press sends the best team-mate to the ball for good, and the player keeps his own man', () => {
  const scene = twoOnOne(), { by, carrier, session, inHand } = scene, helper = by('RCM'), before = metres(helper.position, carrier.position);
  call(scene, 12);
  assert.equal(inHand().slot, 'LCM');
  assert.deepEqual([session.callsHelp, session.helperId, helper.role], [true, helper.id, 'press']);
  assert.ok(metres(helper.position, carrier.position) < before - 3, `${before} -> ${metres(helper.position, carrier.position)} m`);
});

test('the player steers his own man meanwhile, and with the thumb off that one blocks the way to the goal', () => {
  const steered = twoOnOne(), before = steered.man.position.y;
  call(steered, 10, { x: 0, y: -1 });
  assert.ok(steered.man.position.y < before - 1, `${before} -> ${steered.man.position.y}`);
  const blocking = twoOnOne(), { man, metresOf, carrier } = blocking;
  call(blocking, 12);
  const goalSide = metresOf(carrier.position) - metresOf(man.position);
  assert.ok(goalSide > 1 && metres(man.position, carrier.position) < 3, `${goalSide} m goal-side, ${metres(man.position, carrier.position)} m off`);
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

test('a second press sends him back to his place', () => {
  const scene = twoOnOne(), { hold, by, session, simulation } = scene, helper = by('RCM');
  call(scene, 5);
  hold({ ...PRESS, x: 0, y: -1 });
  hold({ x: 0, y: -1 });
  assert.deepEqual([session.callsHelp, session.helperId, simulation.defending.called], [false, null, undefined]);
  assert.notEqual(helper.role, 'press');
});

test('he stays called when they pass, and whoever is the best one then takes over', () => {
  const scene = twoOnOne(), { by, place, at, hold, session, inHand } = scene, wide = place(by('RCB'), at(33, 24));
  place(by('RCM'), at(30, 12));
  call(scene, 3);
  assert.equal(session.helperId, by('RCM').id);
  rivalPasses(scene, { to: 'RCM', spot: [38, 27] });
  hold({}, 9);
  assert.equal(session.callsHelp, true);
  assert.ok([session.helperId, inHand().id].includes(wide.id), 'the one next to the ball now goes for it');
  assert.ok(session.helperId != null && session.helperId !== inHand().id);
});

test('it goes out by itself when the ball is won and when play stops, and does not come back', () => {
  const won = twoOnOne(), { api, simulation, man } = won;
  call(won, 3);
  api.placeSimulationBall(simulation, { teamId: man.teamId, ownerId: man.id, position: { ...man.position } });
  won.hold({});
  assert.equal(won.session.callsHelp, false);
  const stopped = twoOnOne();
  call(stopped, 3);
  Object.assign(stopped.simulation.ball, { ownerId: null, carry: null, position: stopped.at(38, 40), velocity: { x: 0, y: 6 } });
  stopped.hold({}, 5);
  assert.ok(stopped.simulation.ball.restart, 'the ball is out');
  assert.equal(stopped.session.callsHelp, false);
});

test('without the ball at the other side there is nobody to call', () => {
  const scene = twoOnOne(), { api, simulation, man, session, hold } = scene;
  api.placeSimulationBall(simulation, { teamId: man.teamId, ownerId: man.id, position: { ...man.position } });
  hold({});
  hold(PRESS);
  assert.equal(session.callsHelp, false);
});

test('a third man shuts the nearest pass, and nobody stays behind them', () => {
  const scene = twoOnOne(), { by, place, at, rival, simulation, team } = scene, outlet = place(rival('RCM'), at(40, -9));
  for (const other of scene.rivals.players) if (![outlet, scene.carrier].includes(other) && other.slot !== 'GK') place(other, at(80, other.position.y));
  place(by('CAM'), at(35, -14));
  call(scene, 8);
  const [closer, ...others] = team.players.filter(({ role }) => role === 'pressLane');
  assert.deepEqual([closer?.slot, closer?.laneTargetId, others.length], ['CAM', outlet.id, 0]);
  const { ball } = simulation, length = metres(ball.position, outlet.position), off = Math.abs((outlet.position.x - ball.position.x) * (closer.target.y - ball.position.y) - (outlet.position.y - ball.position.y) * (closer.target.x - ball.position.x)) / length;
  assert.ok(off < 1, `${off} m beside the way of the pass`);
  assert.ok(!team.players.some(({ role }) => role === 'cover'));
});

test('it costs something: the back line moves up, and those who press get tired far sooner', () => {
  const lineAndLegs = isCalled => {
    const scene = twoOnOne(), { hold, by, metresOf, simulation } = scene, helper = by('RCM');
    simulation.workload.enabled = true;
    if (isCalled) hold(PRESS);
    const fresh = helper.attributes.fitness;
    hold({ x: 0, y: -1 }, 30);
    return { line: metresOf(by('RCB').position), tired: fresh - helper.attributes.fitness };
  };
  const alone = lineAndLegs(false), helped = lineAndLegs(true);
  assert.ok(helped.line > alone.line + 2, `${alone.line} -> ${helped.line} m from the goal`);
  assert.ok(helped.tired > alone.tired * 4, `${alone.tired} -> ${helped.tired}`);
});

test('one of the back four comes only if nobody else is there, and never the keeper', () => {
  const { hold, session, place, by, at, team } = twoOnOne();
  place(by('RCM'), at(80, 30));
  hold(PRESS);
  hold({});
  assert.ok(['LCB', 'RCB'].includes(team.players.find(({ id }) => id === session.helperId).slot));
});

test('nobody stays called once the player has given the match out of his hand', () => {
  const { hold, api, simulation, by } = twoOnOne();
  hold(PRESS);
  hold({});
  assert.equal(simulation.defending.called.playerId, by('RCM').id);
  api.stepSimulation(simulation);
  assert.equal(simulation.defending.called, undefined);
});
