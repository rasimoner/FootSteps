const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

const STEP_SECONDS = 0.1, PICTURE_SECONDS = 1 / 30, SOLE_AT_REST = 0.2;

function scenario() {
  const { api, run } = loadGame({ quiet: true });
  run("S=fresh();init();startMatch();setMatchView('3d');");
  const sim = api.M.simulation, [home, away] = sim.teams;
  return { api, sim, tackler: home.players.at(-1), opponent: away.players.at(-1) };
}

function tackled(details) {
  const { api, sim, tackler, opponent } = scenario();
  const event = { type: 'tackle', kind: 'sliding', time: sim.time, fromId: tackler.id, toId: opponent.id, ...details };
  sim.events.push(event);
  return { api, sim, event, opponent };
}

for (const [name, details, expected] of [
  ['a slide into the body', { contact: 'player', speed: 9 }, 'slideRecoil'],
  ['a slide that goes on into the legs', { contact: 'ball', followThroughContact: true, speed: 7 }, 'slideRecoil'],
  ['a boot against the legs', { kind: 'standing', contact: 'player', speed: 5 }, 'slideRecoil'],
  ['ball only', { contact: 'ball', speed: 10 }, undefined],
  ['miss', { contact: 'none', speed: 10 }, undefined],
]) {
  test(`he keeps his feet: ${name}`, async () => {
    const { api, sim, event, opponent } = tackled(details);
    const scene = await sceneFixture(), captured = api.captureSimulationFrame(sim);
    const draw = offset => {
      scene.actors.apply(api.sampleSimulationScene({ frame: { ...captured, physicsTime: event.time + offset } }, { immediate: true }));
      return scene.runtime.players.find(player => player.id === opponent.id);
    };
    assert.equal(draw(-0.01).act?.name, undefined, 'no reaction before collision');
    const before = JSON.stringify(api.snapshotSimulation(sim)), actor = draw(0.16);
    assert.equal(actor.act?.name, expected);
    if (expected) assert.equal(actor.act.t0, event.time, 'reaction starts at the recorded contact');
    assert.equal(JSON.stringify(api.snapshotSimulation(sim)), before, 'presentation must not mutate the match');
    assert.equal(actor.model.position.x, opponent.position.x);
    assert.equal(actor.model.position.z, opponent.position.y);
    assert.equal(draw(2).act?.name, undefined, 'reaction ends');
  });
}

const PARTS = ['Hips', 'Spine2', 'Head', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm'];

/* The motor says how badly he has lost his balance and which way it took him; `thrown` is measured from the way he looks,
   to his left. `turning` is how fast the motor turns him meanwhile. */
async function filmFall({ kind, thrown, seconds, turning = 0 }) {
  const { api, sim, opponent } = scenario(), ticks = Math.round(seconds / STEP_SECONDS), bearing = opponent.heading - thrown;
  opponent.velocity = { x: 0, y: 0 };
  opponent.duel.unsteady = { kind, x: 3 * Math.cos(bearing), y: 3 * Math.sin(bearing), sinceTick: sim.tick, untilTick: sim.tick + ticks };
  const scene = await sceneFixture(), captured = api.captureSimulationFrame(sim), since = captured.physicsTime, pictures = [];
  for (let time = -0.2; time < seconds; time += PICTURE_SECONDS) {
    const frame = api.sampleSimulationScene({ frame: { ...captured, physicsTime: since + time } }, { immediate: true });
    frame.players.find(player => player.id === opponent.id).heading += turning * Math.max(0, time);
    scene.actors.apply(frame);
    const actor = scene.runtime.players.find(player => player.id === opponent.id), place = new scene.THREE.Vector3();
    pictures.push({ time, act: actor.act?.name, yaw: actor.model.rotation.y, roll: actor.model.rotation.z,
      heights: Object.fromEntries(PARTS.map(name => [name, actor.bones[name].getWorldPosition(place).y])) });
  }
  return pictures;
}

const lowestOf = (pictures, part) => Math.min(...pictures.map(({ heights }) => heights[part]));
const at = (pictures, seconds) => pictures.find(({ time }) => time >= seconds);

for (const [way, thrown, act] of [['forwards', 0.3, 'fallForward'], ['backwards', Math.PI - 0.3, 'fallBack'], ['to his left', Math.PI / 2, 'slideFall'], ['to his right', -Math.PI / 2, 'slideFall']])
  test(`thrown ${way} he falls that way, lies on the grass and gets up again`, async () => {
    const pictures = await filmFall({ kind: 'fall', thrown, seconds: 1.6 });
    assert.ok(at(pictures, 0.3).act.startsWith(act), `he does ${at(pictures, 0.3).act}`);
    assert.ok(lowestOf(pictures, 'Hips') < 0.6, `his hips come down to ${lowestOf(pictures, 'Hips').toFixed(2)} m`);
    const near = PARTS.filter(part => lowestOf(pictures, part) < 0.25);
    assert.ok(near.length >= 4, `only ${near} come near the grass`);
    for (const { time, heights } of pictures) for (const part of PARTS) assert.ok(heights[part] > -0.02, `his ${part} is ${(-heights[part] * 100).toFixed(1)} cm in the grass at ${time.toFixed(2)} s`);
    assert.ok(Math.min(...PARTS.map(part => at(pictures, 0.7).heights[part])) < SOLE_AT_REST, 'something of him lies on the grass');
    assert.ok(at(pictures, 1.55).heights.Hips > 0.8, 'he is on his feet again');
  });

test('thrown backwards he sits on the grass, not over it', async () => {
  const pictures = await filmFall({ kind: 'fall', thrown: Math.PI, seconds: 1.6 });
  assert.ok(lowestOf(pictures, 'Hips') < 0.2, `his hips are ${lowestOf(pictures, 'Hips').toFixed(2)} m high`);
  for (const hand of ['LeftHand', 'RightHand']) assert.ok(lowestOf(pictures, hand) < 0.2, `his ${hand} is ${lowestOf(pictures, hand).toFixed(2)} m high`);
});

for (const [side, thrown, knee, other] of [['left', Math.PI / 2, 'LeftLeg', 'RightLeg'], ['right', -Math.PI / 2, 'RightLeg', 'LeftLeg']])
  test(`a lighter blow to his ${side}: down on one knee, the other foot stays on the grass`, async () => {
    const pictures = await filmFall({ kind: 'knee', thrown, seconds: 0.95 });
    const [down, up] = [knee, other].map(part => lowestOf(pictures.filter(({ time }) => time > 0.3 && time < 0.6), part));
    assert.ok(Math.min(down, up) < 0.14, `the knee is ${Math.min(down, up).toFixed(2)} m high`);
    assert.ok(Math.max(down, up) > 0.4, `the other one is ${Math.max(down, up).toFixed(2)} m high`);
    assert.ok(down < up, `he goes down on the ${other}`);
  });

test('falls to either side are each other\'s mirror: the tilt and the hand that catches him switch', async () => {
  const [left, right] = await Promise.all([1, -1].map(side => filmFall({ kind: 'fall', thrown: side * Math.PI / 2, seconds: 1.6 })));
  const [toLeft, toRight] = [left, right].map(pictures => at(pictures, 0.49)), hands = ({ heights }) => heights.LeftHand - heights.RightHand;
  assert.notEqual(toLeft.act, toRight.act);
  assert.ok(Math.abs(toLeft.roll) > 0.45 && toLeft.roll * toRight.roll < 0, 'he tips the way he is thrown');
  assert.ok(Math.abs(hands(toLeft)) > 0.1 && hands(toLeft) * hands(toRight) < 0, 'the lower hand is on the side he falls to');
});

test('he lands the way he fell, however the simulation turns him meanwhile', async () => {
  const pictures = await filmFall({ kind: 'fall', thrown: Math.PI / 2, seconds: 1.6, turning: 1.75 });
  const turned = Math.abs(at(pictures, 0.6).yaw - at(pictures, 0).yaw);
  assert.ok(turned < 0.15, `he spins ${(turned * 180 / Math.PI).toFixed(0)} degrees on the grass`);
});
