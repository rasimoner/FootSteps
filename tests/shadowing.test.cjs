const test = require('node:test');
const assert = require('node:assert/strict');
const { handInDefence, strew } = require('./support/hand-in-defence.cjs');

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

test('close marking: half turned, in short steps, and round with the man when that one turns', () => {
  const scene = oneOnOne({ from: [29.5, 5], runs: step => [0, step < 25 ? 2.2 : -2.2] }), { man, carrier } = scene, sides = [], paces = [];
  scene.watch({ action: 'mark' }, 50, () => {
    const at = Math.atan2(carrier.position.y - man.position.y, carrier.position.x - man.position.x) - man.heading;
    sides.push(Math.sign(Math.sin(at))); paces.push(Math.hypot(man.velocity.x, man.velocity.y));
    assert.ok(looksAt(man, carrier.position) < 75, 'he never turns his back on him');
  });
  assert.notEqual(sides[20], sides[48], 'he turns with him');
  assert.ok(Math.max(...paces.slice(10)) < 4.5, `${Math.max(...paces.slice(10))} m/s`);
  assert.ok(metres(man.position, carrier.position) < 3);
});

test('a ball that is nobody\'s he goes and gets by himself', () => {
  const scene = oneOnOne(), { api, simulation, man, place, carrier, at, hold } = scene;
  place(carrier, at(60, -20));
  api.placeSimulationBall(simulation, { teamId: 'user', ownerId: null, position: at(27, 8) });
  hold({}, 25);
  assert.equal(simulation.ball.ownerId ?? simulation.ball.carry?.playerId, man.id);
});
