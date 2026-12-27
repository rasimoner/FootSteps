const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLab } = require('./support/lab.cjs');
const { loadGame } = require('./support/game.cjs');

const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

function naturalMatch(api, seed) {
  const input = api.createLabScenario({ seed });
  input.durationSeconds = 420;
  return api.createSimulation(input);
}

// Walks a natural-length match and hands every settled tick where a field player has the ball to the observer.
function watchCarriers(api, seed, observe) {
  const simulation = naturalMatch(api, seed);
  let owned = 0, spell = { id: null, ticks: 0 };
  for (let tick = 0; tick < 2400 && simulation.match.phase !== 'ended'; tick++) {
    if (simulation.paused) api.resumeSimulation(simulation);
    api.stepSimulation(simulation);
    const ball = simulation.ball;
    const owner = simulation.teams.flatMap(team => team.players).find(player => player.id === ball.ownerId);
    if (!owner || owner.slot === 'GK') { spell = { id: null, ticks: 0 }; continue; }
    spell = spell.id === owner.id ? { id: owner.id, ticks: spell.ticks + 1 } : { id: owner.id, ticks: 0 };
    owned++;
    // The ball is still arriving at a fresh owner's feet; it settles over the first moments.
    if (spell.ticks >= 8 && !ball.control) observe({ owner, ball, tick });
  }
  assert.ok(owned > 300, `only ${owned} carried ticks`);
}

test('a carrier running at speed keeps the ball on his running line, not beside it', () => {
  const { api } = loadLab();
  for (const seed of [1, 2, 3]) watchCarriers(api, seed, ({ owner, ball, tick }) => {
    const speed = Math.hypot(owner.velocity.x, owner.velocity.y);
    if (speed < 2.5) return;
    const toBall = Math.atan2(ball.position.y - owner.position.y, ball.position.x - owner.position.x);
    const gap = Math.abs(wrap(Math.atan2(owner.velocity.y, owner.velocity.x) - toBall));
    assert.ok(gap <= 0.9, `seed ${seed} tick ${tick}: ${owner.id} runs ${speed.toFixed(1)} m/s with the ball ${gap.toFixed(2)} rad off his path`);
  });
});

// A boot that has to come round in a hurry gets a little ahead of that once in many thousand steps.
test('a carrier who turns on the spot does not make the ball orbit him', () => {
  const { api } = loadLab();
  let hurried = 0;
  for (const seed of [1, 2, 3]) {
    const swing = new Map();
    watchCarriers(api, seed, ({ owner, ball, tick }) => {
      if (Math.hypot(owner.velocity.x, owner.velocity.y) >= 0.6) { swing.delete(owner.id); return; }
      const angle = Math.atan2(ball.position.y - owner.position.y, ball.position.x - owner.position.x);
      const before = swing.get(owner.id);
      swing.set(owner.id, { angle, tick });
      if (before?.tick !== tick - 1) return;
      const orbit = Math.abs(wrap(angle - before.angle));
      if (orbit > 0.2) hurried++;
      assert.ok(orbit <= 0.4 && hurried <= 1, `seed ${seed} tick ${tick}: the ball circled ${owner.id} by ${orbit.toFixed(2)} rad in one step`);
    });
  }
});

test('the scene turns a running carrier\'s body toward his path, but leaves a jockeying defender facing the ball', () => {
  const game = loadGame({ quiet: true });
  const runner = id => ({ id, heading: 0.9, position: { x: 0, y: 0 }, velocity: { x: 5, y: 0 } });
  const frame = physicsTime => ({ tick: 1, half: 1, phase: 'play', physicsTime, matchTime: 10, players: [runner('carrier'), runner('defender')], contacts: [],
    ball: { position: { x: 0.35, y: 0 }, height: 0, velocity: { x: 5, y: 0 }, ownerId: 'carrier' } });
  const scene = game.api.sampleSimulationScene({ previousFrame: frame(0), frame: frame(0.1), accumulatorSeconds: 0.1 });
  const body = id => Math.abs(wrap(Math.PI / 2 - scene.players.find(player => player.id === id).heading));
  assert.ok(body('carrier') <= 0.46, `the carrier's body is ${body('carrier').toFixed(2)} rad off his path`);
  assert.ok(Math.abs(body('defender') - 0.9) < 0.01, 'a player without the ball keeps the simulated heading');
});

test('a carrier at speed keeps the ball a little ahead of him, not under his feet', () => {
  const { api } = loadLab(), distances = [];
  for (const seed of [1, 2, 3, 4]) {
    const simulation = naturalMatch(api, seed);
    for (let tick = 0; tick < 2400 && simulation.match.phase !== 'ended'; tick++) {
      if (simulation.paused) api.resumeSimulation(simulation);
      api.stepSimulation(simulation);
      const id = simulation.ball.ownerId ?? simulation.ball.carry?.playerId;
      const carrier = simulation.teams.flatMap(team => team.players).find(player => player.id === id);
      if (!carrier || carrier.slot === 'GK' || Math.hypot(carrier.velocity.x, carrier.velocity.y) < 3.5) continue;
      distances.push(Math.hypot(simulation.ball.position.x - carrier.position.x, simulation.ball.position.y - carrier.position.y));
    }
  }
  distances.sort((a, b) => a - b);
  const median = distances[Math.floor(distances.length / 2)], wide = distances[Math.floor(distances.length * 0.95)];
  assert.ok(distances.length >= 500, `only ${distances.length} fast carried ticks`);
  assert.ok(median >= 0.45, `the median ball distance of a fast carrier is ${median.toFixed(2)} m`);
  assert.ok(wide <= 1.4, `the ball of a fast carrier is often ${wide.toFixed(2)} m away`);
});

test('a keeper with the ball in his hands is seen turning to the team-mate he throws to, also while he still walks', () => {
  const { api } = loadGame({ quiet: true }), at = heading => ({ id: 'GK', slot: 'GK', position: { x: -45, y: 0 }, velocity: { x: 3, y: 0 }, heading, distanceMetres: 0 });
  const frame = (tick, heading) => ({ tick, physicsTime: tick / 10, phase: 'playing', contacts: [], players: [at(heading)],
    ball: { ownerId: 'GK', heldBy: 'GK', position: { x: -45, y: 0 }, velocity: { x: 0, y: 0 }, height: 1, carry: null } });
  const [keeper] = api.sampleSimulationScene({ previousFrame: frame(1, 1.2), frame: frame(2, 1.8), accumulatorSeconds: 0.05 }).players;
  assert.ok(Math.abs(wrap(Math.PI / 2 - keeper.heading - 1.5)) < 1e-6, `drawn facing ${(Math.PI / 2 - keeper.heading).toFixed(2)}, the motor has him at 1.50`);
});
