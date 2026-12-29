const test = require('node:test');
const assert = require('node:assert/strict');
const { handInDefence, strew } = require('./support/hand-in-defence.cjs');

const metres = (left, right) => Math.hypot(left.x - right.x, left.y - right.y);
const degreesPast = ({ position, heading }, spot) => { const at = Math.atan2(spot.y - position.y, spot.x - position.x) - heading; return Math.abs(Math.atan2(Math.sin(at), Math.cos(at))) * 180 / Math.PI; };

/* One against one, thirty-two metres from the goal, and everybody else far away. The rival goes `forward` metres a second towards the goal and
   `across`, and the thumb pushes as `stick` says, in the same way. */
function against({ from = [30, 6], forward = 0, across = 0, stick, run = false, steps = 20 }) {
  const scene = handInDefence({ ball: [32, 6], slot: 'RCB' }), { carrier, man, team, simulation, hold, place, at } = scene, seen = [];
  strew(scene, ['RCB']);
  place(man, at(...from));
  const velocity = { x: -forward * team.direction, y: across }, start = { ...man.position };
  for (let step = 0; step < steps; step++) {
    Object.assign(carrier, { velocity: { ...velocity }, target: { x: carrier.position.x + velocity.x * 3, y: carrier.position.y + velocity.y * 3 } });
    hold({ x: stick[0] * team.direction, y: stick[1], run });
    seen.push({ mode: man.motionMode, away: metres(man.position, carrier.position), past: degreesPast(man, carrier.position), speed: Math.hypot(man.velocity.x, man.velocity.y) });
  }
  return { ...scene, seen, last: seen.at(-1), moved: { out: (man.position.x - start.x) * team.direction, across: man.position.y - start.y }, fouls: simulation.events.filter(({ type, fromId }) => type === 'foul' && fromId === man.id) };
}

test('near the man on the ball he turns to him and goes with him in short steps, wherever the stick leads him', () => {
  const { seen, moved } = against({ across: 2.5, stick: [0, 0.8] });
  assert.ok(seen.slice(2).every(({ mode, past }) => mode === 'jockey' && past < 75), 'half turned to him all the way');
  assert.ok(moved.across > 2, `goes ${moved.across} m with the stick`);
  assert.ok(Math.max(...seen.map(({ speed }) => speed)) < 4.6);
});

test('the stick leads him away again, and farther off he runs as ever', () => {
  const { last, moved } = against({ stick: [-1, 0], steps: 16 });
  assert.ok(moved.out < -3, `${-moved.out} m back`);
  assert.equal(last.mode, 'manualSteering');
  assert.ok(last.speed > 4.5, `${last.speed} m/s`);
});

test('told to sprint he does so at once', () => {
  const { seen } = against({ stick: [0, 1], run: true, steps: 5 });
  assert.ok(seen.every(({ mode }) => mode === 'manualSteering'));
});

test('one who runs past him he turns and runs after', () => {
  const { seen } = against({ from: [31, 7.5], forward: 5, stick: [-1, 0], steps: 16 });
  assert.equal(seen.at(-1).mode, 'manualSteering');
  assert.ok(seen.at(-1).speed > 3.5, `${seen.at(-1).speed} m/s`);
});

test('pushed right at the man, from before him or from behind, he goes along with him and does not run him over', () => {
  for (const [from, stick, forward] of [[[30, 6], [1, 0], 0], [[33.5, 6], [-1, 0], 1.5], [[33.2, 6.8], [-0.9, -0.4], 1]]) {
    const { seen, fouls } = against({ from, stick, forward, steps: 25 });
    assert.equal(fouls.length, 0);
    assert.ok(Math.min(...seen.map(({ away }) => away)) > 0.5 && seen.at(-1).away < 1.4, `${from}: ${Math.min(...seen.map(({ away }) => away))} to ${seen.at(-1).away} m`);
  }
});
