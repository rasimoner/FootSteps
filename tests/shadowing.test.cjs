const test = require('node:test');
const assert = require('node:assert/strict');
const { handInDefence, strew, rivalPasses } = require('./support/hand-in-defence.cjs');

const metres = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);

// One against one, twenty-five metres from the goal, and everybody else far away.
function oneOnOne({ from = [24, 3], runs = null } = {}) {
  const scene = handInDefence({ ball: [32, 6], slot: 'RCB' });
  strew(scene, ['RCB']);
  scene.place(scene.man, scene.at(...from));
  const { carrier, simulation, team } = scene, start = { ...carrier.position };
  // The rival does as the scene says and nothing else.
  const lead = step => {
    if (!runs) return Object.assign(carrier, { position: { ...start }, velocity: { x: 0, y: 0 }, target: { ...start } });
    const [forward, across] = runs(step); carrier.velocity = { x: -forward * team.direction, y: across };
    return Object.assign(carrier, { target: { x: carrier.position.x + carrier.velocity.x * 3, y: carrier.position.y + carrier.velocity.y * 3 } });
  };
  return { ...scene, watch(input, steps, see = () => {}) { for (let step = 0; step < steps; step++) { lead(step); scene.hold(input); see(simulation); } } };
}

const looksAt = (man, spot) => {
  const at = Math.atan2(spot.y - man.position.y, spot.x - man.position.x) - man.heading;
  return Math.abs(Math.atan2(Math.sin(at), Math.cos(at))) * 180 / Math.PI;
};

test('with the thumb off he goes between the ball and his goal, stands up to the man and does not touch the ball', () => {
  const scene = oneOnOne({ from: [36, 0] }), { man, carrier, metresOf, simulation } = scene;
  scene.watch({}, 40);
  assert.ok(metresOf(man.position) < metresOf(carrier.position) - 1, 'goal-side');
  const away = metres(man.position, carrier.position);
  assert.ok(away > 1.4 && away < 2.8, `${away} m`);
  assert.ok(looksAt(man, carrier.position) < 60, `looks ${looksAt(man, carrier.position)} degrees past him`);
  assert.equal(simulation.ball.ownerId ?? simulation.ball.carry?.playerId, carrier.id);
  assert.ok(!simulation.events.some(({ type, fromId }) => ['tackle', 'foul'].includes(type) && fromId === man.id));
});

test('from behind the man he runs round him to get goal-side, and does not push him in the back', () => {
  const scene = oneOnOne({ from: [35, 6.2] }), { man, carrier, metresOf, simulation } = scene;
  let nearest = Infinity;
  scene.watch({}, 30, () => { nearest = Math.min(nearest, metres(man.position, carrier.position)); });
  assert.ok(nearest > 1, `${nearest} m from him on the way`);
  assert.ok(metresOf(man.position) < metresOf(carrier.position) - 1, 'and gets there');
  assert.ok(!simulation.events.some(({ type }) => type === 'foul'));
});

/* The ball lies `degrees` from the way he shows to the man on it and stays there: after how many seconds he puts his foot in, if ever. `led` is
   the man in the player's hand, `thumb` what the player does with him. */
function putsFootInAfter({ degrees, led = 'RCB', thumb = {} }) {
  const scene = handInDefence({ ball: [32, 6], slot: led });
  strew(scene, ['RCB']);
  const { carrier, api, simulation, place, by } = scene, defender = by('RCB'), { heading, position: { x, y } } = carrier, angle = heading + degrees * Math.PI / 180;
  const spot = { x: x + Math.cos(angle) * 1.5, y: y + Math.sin(angle) * 1.5 };
  for (let step = 1; step <= 14; step++) {
    place(defender, spot); Object.assign(place(carrier, { x, y }), { heading, target: { x, y } });
    api.placeSimulationBall(simulation, { teamId: carrier.teamId, ownerId: carrier.id, position: { x: x + Math.cos(heading) * 0.6, y: y + Math.sin(heading) * 0.6 } });
    scene.hold(thumb);
    if (defender.duel.tackle) return { seconds: step * 0.1, kind: defender.duel.tackle.kind };
  }
  return null;
}

test('once the ball lies open before him he puts his foot in, a moment later than the player could', () => {
  const { seconds, kind } = putsFootInAfter({ degrees: 0 });
  assert.equal(kind, 'standing');
  assert.ok(seconds >= 0.4 && seconds <= 0.8, `after ${seconds} s`);
  assert.equal(putsFootInAfter({ degrees: 180 }), null, 'never from behind');
});

test('so does a team-mate at the ball while the player leads somebody else', () => {
  const { seconds, kind } = putsFootInAfter({ degrees: 0, led: 'ST', thumb: { x: 1, y: 0 } });
  assert.equal(kind, 'standing');
  // How long he needs to be sure of it is a matter of how good a defender he is.
  assert.ok(seconds >= 0.4 && seconds <= 1.1, `after ${seconds} s`);
});

test('the man whom the player steers never does it by himself', () => {
  assert.equal(putsFootInAfter({ degrees: 0, thumb: { x: 0, y: 0.3 } }), null);
});

test('a pass that comes by he steps into, one far from him he leaves to the player', () => {
  const touches = aside => {
    const scene = handInDefence({ ball: [38, -12], slot: 'LCM' }), { man, place, at, hold, simulation } = scene;
    strew(scene, ['LCM']);
    place(man, at(38 - aside, 0));
    rivalPasses(scene, { to: 'RCM', spot: [38, 14] });
    hold({}, 25);
    return simulation.events.some(({ type, toId, fromId, success }) => ['interception', 'firstTouch'].includes(type) && [toId, fromId].includes(man.id) && success !== false);
  };
  assert.equal(touches(1.6), true);
  assert.equal(touches(9), false);
});

test('the one who is nearest goes for the ball, whether the player steers his man or not', () => {
  const presserIs = (input, spot = [35.5, 4]) => {
    const scene = handInDefence({ ball: [38, 4], slot: 'LCM' }), { by, place, at, hold, man, team } = scene;
    strew(scene, ['LCM', 'RCM', 'LCB', 'RCB']);
    place(man, at(...spot)); place(by('RCM'), at(37, 12)); place(by('LCB'), at(16, -5)); place(by('RCB'), at(16, 7));
    hold(input, 6);
    return team.players.filter(({ role }) => role === 'press').map(({ slot }) => slot).join();
  };
  const FAR_OFF = [22, -20];
  assert.equal(presserIs({}), 'LCM');
  assert.equal(presserIs({ x: 0, y: 0.3 }), 'LCM');
  assert.equal(presserIs({}, FAR_OFF), 'RCM');
  assert.equal(presserIs({ x: 0, y: 0.3 }, FAR_OFF), 'RCM');
});

test('a ball that is nobody\'s he goes and gets by himself', () => {
  const scene = oneOnOne(), { api, simulation, man, place, carrier, at, hold } = scene;
  place(carrier, at(60, -20));
  api.placeSimulationBall(simulation, { teamId: 'user', ownerId: null, position: at(27, 8) });
  hold({}, 25);
  assert.equal(simulation.ball.ownerId ?? simulation.ball.carry?.playerId, man.id);
});
