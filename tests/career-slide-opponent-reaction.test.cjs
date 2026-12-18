const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

function scenario(details) {
  const { api, run } = loadGame({ quiet: true });
  run("S=fresh();init();setExperimentalMatchEngine(true);startMatch();setMatchView('3d');");
  const sim = api.M.simulation, [home, away] = sim.teams;
  const tackler = home.players.at(-1), opponent = away.players.at(-1);
  const event = { type: 'tackle', kind: 'sliding', time: sim.time, fromId: tackler.id, toId: opponent.id, ...details };
  sim.events.push(event);
  return { api, sim, event, opponent };
}

for (const [name, details, expected] of [
  ['strong body-first impact', { contact: 'player', speed: 9 }, 'slideFall'],
  ['low-speed body-first impact', { contact: 'player', speed: 7 }, 'slideRecoil'],
  ['light follow-through', { contact: 'ball', followThroughContact: true, speed: 7 }, 'slideRecoil'],
  ['hard follow-through', { contact: 'ball', followThroughContact: true, bodyContact: true, speed: 10 }, 'slideFall'],
  ['ball only', { contact: 'ball', speed: 10 }, undefined],
  ['miss', { contact: 'none', speed: 10 }, undefined],
  ['standing tackle', { kind: 'standing', contact: 'player', speed: 10 }, undefined],
]) {
  test(`opponent animation: ${name}`, async () => {
    const { api, sim, event, opponent } = scenario(details);
    const scene = await sceneFixture();
    const captured = api.captureSimulationFrame(sim);
    scene.actors.apply(api.sampleSimulationScene({ frame: { ...captured, physicsTime: event.time - .01 } }, { immediate: true }));
    const actor = scene.runtime.players.find(player => player.id === opponent.id);
    assert.equal(actor.act?.name, undefined, 'no reaction before collision');
    const before = JSON.stringify(api.snapshotSimulation(sim));
    scene.actors.apply(api.sampleSimulationScene({ frame: { ...captured, physicsTime: event.time + .16 } }, { immediate: true }));
    assert.equal(actor.act?.name, expected);
    if (expected) assert.equal(actor.act.t0, event.time, 'reaction starts at the recorded contact');
    assert.equal(JSON.stringify(api.snapshotSimulation(sim)), before, 'presentation must not mutate the match');
    assert.equal(actor.model.position.x, opponent.position.x);
    assert.equal(actor.model.position.z, opponent.position.y);
    scene.actors.apply(api.sampleSimulationScene({ frame: { ...captured, physicsTime: event.time + 2 } }, { immediate: true }));
    assert.equal(actor.act?.name, undefined, 'reaction ends');
  });
}


test('a hard slide lowers the hips without pivoting as the simulation turns the player', async () => {
  const { api, sim, event, opponent } = scenario({ contact: 'player', speed: 9 });
  const scene = await sceneFixture(), captured = api.captureSimulationFrame(sim);
  const render = (offset, turn = 0) => {
    const frame = api.sampleSimulationScene({ frame: { ...captured, physicsTime: event.time + offset } }, { immediate: true });
    frame.players.find(player => player.id === opponent.id).heading += turn;
    scene.actors.apply(frame);
    return scene.runtime.players.find(player => player.id === opponent.id);
  };
  const height = (actor, bone) => actor.bones[bone].getWorldPosition(new scene.THREE.Vector3()).y;
  const initial = render(-.01);
  const upright = height(initial, 'Hips');
  const impact = render(.07);
  const heading = impact.model.rotation.y;
  const landing = render(.49, .86);
  assert.ok(Math.abs(landing.model.rotation.y - heading) < .12, 'landing must not rotate around either foot');
  assert.ok(height(landing, 'Hips') < upright - .23, 'body weight must visibly drop');
  const support = ['LeftLeg', 'RightLeg', 'LeftHand', 'RightHand'].map(bone => height(landing,bone));
  assert.ok(support.filter(y => y < .24).length >= 2, `at least two supports must come near the turf: ${support.map(y => y.toFixed(3)).join(', ')}, hips ${height(landing, 'Hips').toFixed(3)}`);
  assert.ok(Math.min(...support) >= -.015, 'hands and knees should not sink into the turf');
  const landed = checkAsymmetricRecovery(landing, height, render);
  const recovered = render(1.8, .86);
  assert.equal(recovered.act?.name, undefined);
  assert.ok(height(recovered, 'Hips') > landed + .2);
});

function checkAsymmetricRecovery(landing, height, render) {
  assert.ok(Math.abs(landing.model.rotation.z) > .45, 'body must tip sideways instead of dropping straight to both knees');
  assert.ok(Math.abs(height(landing, 'LeftHand') - height(landing, 'RightHand')) > .10, 'one hand braces before the other');
  const landed = height(landing, 'Hips');
  const rising = render(1.12, .86);
  assert.ok(Math.abs(rising.model.rotation.z) < .40, 'body recovers from the sideways tilt before standing');
  assert.ok(Math.abs(height(rising,'LeftLeg') - height(rising,'RightLeg')) > .09, 'one knee comes up before the other');
  return landed;
}


test('the same impact from opposite sides switches the fall and the supporting hand', async () => {
  const right = await sideFall(1);
  const left = await sideFall(-1);
  assert.deepEqual([right.action, left.action], ['slideFall', 'slideFallOpposite']);
  assert.ok(right.roll > .45 && left.roll < -.45, 'fall tilt must follow the direction away from contact');
  assert.ok(Math.abs(right.hands) > .10 && Math.abs(left.hands) > .10 && right.hands * left.hands < 0,
    'the lower hand must switch when the contact side switches');
});

async function sideFall(side) {
  const { api, sim, event, opponent } = scenario({ contact: 'player', speed: 9, victimHeading: 0,
    victimPosition: { x: 0, y: 0 }, fromPos: { x: -.4, y: -side } });
  const scene = await sceneFixture(), frame = api.captureSimulationFrame(sim);
  for (const seconds of [.08,.49]) {
    scene.actors.apply(api.sampleSimulationScene({ frame: { ...frame, physicsTime: event.time + seconds } }, { immediate: true }));
  }
  const actor = scene.runtime.players.find(player => player.id === opponent.id);
  const hand = name => actor.bones[name].getWorldPosition(new scene.THREE.Vector3()).y;
  return { action: actor.act?.name, roll: actor.model.rotation.z, hands: hand('LeftHand') - hand('RightHand') };
}
