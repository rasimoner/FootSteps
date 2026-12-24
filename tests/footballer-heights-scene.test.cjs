/* Footballers of every height on the pitch: the simulation plays with one size of man, so whatever the scene does with
   a body (strides, boots on the ball, hands that meet) has to fit a tall and a short one too. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { aerialFixture } = require('./support/aerial.cjs');
const { loadGame } = require('./support/game.cjs');
const { keeperScene } = require('./support/keeper-scene.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { headContactMetres } = require('../src/data/match-sim-view.json').pose;
const { handshakeGap, handshakeZ, handshakePalm: grip } = require('../src/data/match-sim-view.json').matchIntro.lineup;

const SHORT = .93, MODEL = 1, TALL = 1.09;

async function onePlayer(size) {
  const { api, runtime, THREE } = await sceneFixture(), kit = api.simulationSceneKit({ primaryColor: '#228244', secondaryColor: '#ffffff' }, { slot: 'ST' });
  const actor = runtime.addPlayer({ id: 1, key: '1', side: 'user', no: 10, role: 'ST', kit });
  actor.model.scale.setScalar(size);
  return { runtime, actor, at: name => actor.bones[name].getWorldPosition(new THREE.Vector3()), THREE };
}

test('a taller man takes longer strides, so nobody\'s boots slide over the grass', async () => {
  const stridesPerSecond = async size => {
    const { runtime, actor } = await onePlayer(size);
    actor.vel.set(6, 0, 0);
    let turned = 0;
    for (let frame = 0; frame < 60; frame++) { const before = actor.phase; runtime.pose(actor, 1 / 60); turned += (actor.phase - before + 1) % 1; }
    return turned;
  };
  const model = await stridesPerSecond(MODEL);
  for (const size of [SHORT, TALL]) assert.ok(Math.abs(await stridesPerSecond(size) * size / model - 1) < 1e-6);
});

test('a boot reaches the point it is sent to, whatever the length of the leg', async () => {
  for (const size of [SHORT, MODEL, TALL]) {
    const { runtime, actor, at, THREE } = await onePlayer(size);
    runtime.pose(actor, 0);
    const target = at('RightToeBase').add(new THREE.Vector3(.05, .22, .18));
    assert.ok(runtime.footIK(actor, 'Right', target, 1).distanceTo(target) < .02, `size ${size}`);
  }
});

test('whoever heads the ball meets it where the simulation has it: a short man jumps higher', async () => {
  const lab = async size => {
    const { actors, runtime, THREE } = await sceneFixture({ sizeOf: () => size });
    const player = { id: 1, number: 9, slot: 'ST', teamId: 'user', heading: 0, position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 },
      motionMode: 'running', duel: {}, keeper: {} };
    actors.apply({ players: [player], physicsTime: 1, matchTime: 0, half: 1, phase: 'playing', ball: { position: { x: 0, y: headContactMetres, z: .1 }, velocity: { x: 0, y: 0, z: 0 } },
      contacts: [{ type: 'aerialContact', kind: 'header', time: 1, fromId: 1, height: headContactMetres }] });
    return runtime.players[0].bones.Head.getWorldPosition(new THREE.Vector3()).y;
  };
  const model = await lab(MODEL);
  for (const size of [SHORT, TALL]) assert.ok(Math.abs(await lab(size) - model) < .03, `${size}: ${await lab(size)} beside ${model}`);
});

test('a tall and a short captain shake hands halfway', async () => {
  const { api, runtime, THREE } = await sceneFixture(), kit = api.simulationSceneKit({ primaryColor: '#228244', secondaryColor: '#ffffff' }, { slot: 'ST' });
  const captains = [-1, 1].map(side => ({ id: side, introCaptain: true, position: new THREE.Vector3(side * handshakeGap, 0, handshakeZ) }));
  const actors = captains.map(({ id: side, position }) => {
    const actor = runtime.addPlayer({ id: side, key: String(side), side: 'user', no: 10, role: 'ST', kit });
    runtime.place(actor, position, -side * Math.PI / 2);
    actor.model.position.copy(position);
    actor.model.rotation.y = actor.heading = -side * Math.PI / 2;
    actor.model.scale.setScalar(side < 0 ? SHORT : TALL);
    actor.A.idle.setEffectiveWeight(1);
    actor.mixer.setTime(.3);
    actor.model.updateMatrixWorld(true);
    return actor;
  });
  api.poseOpeningCaptains(runtime, captains, (grip.reachEnd + grip.releaseStart) / 2);
  const [low, high] = actors.map(({ bones: { RightHand: hand } }) => hand.localToWorld(new THREE.Vector3(-grip.spacing / 2, 0, 0)));
  assert.ok(low.distanceTo(high) < .06, `palms ${(low.distanceTo(high) * 100).toFixed(1)} cm apart`);
});

test('a keeper of any height stands on the grass and gets up onto it after a dive', async () => {
  for (const size of [SHORT, TALL]) {
    const scene = await keeperScene({ sizeOf: () => size });
    for (const time of [.5, 1.9, 4]) {
      scene.draw(time);
      const lowest = Math.min(...Object.values(scene.points()).map(({ y }) => y));
      assert.ok(lowest > -.03 && lowest < .12, `size ${size} at ${time} s: ${lowest}`);
    }
    assert.ok(scene.bone('Hips').y > .8 * size, 'he is up again');
  }
});

// a cross that drops behind a striker with his back to goal: he kicks it overhead
function overheadKick() {
  const fixture = aerialFixture({ direction: 1, bicycle: true }), { simulation, player, api } = fixture, game = loadGame({ quiet: true });
  Object.assign(player.attributes, { technique: 95, finishing: 95, dribbling: 95 });
  Object.assign(simulation.ball, { position: { x: player.position.x + 3.6, y: player.position.y }, height: 3.15, verticalVelocity: -2, velocity: { x: -8, y: 0 } });
  const frames = [game.api.captureSimulationFrame(simulation)], strike = () => simulation.events.find(event => event.type === 'aerialContact' && event.kind === 'bicycle');
  while (!strike() && frames.length < 12) { api.stepSimulation(simulation); frames.push(game.api.captureSimulationFrame(simulation)); }
  const hit = strike(), [previousFrame, frame] = frames.slice(-2);
  return { hit, player, play: game.api.sampleSimulationScene({ previousFrame, frame, accumulatorSeconds: hit.time - previousFrame.physicsTime }) };
}

test('an overhead kick meets the ball with the boot of a short and of a tall striker', async () => {
  const { hit, player, play } = overheadKick();
  for (const size of [SHORT, MODEL, TALL]) {
    const { actors, runtime, THREE } = await sceneFixture({ sizeOf: () => size });
    actors.apply(play);
    const { bones } = runtime.players.find(({ id }) => id === player.id), target = new THREE.Vector3(hit.fromPos.x, hit.height + .11, hit.fromPos.y);
    const gap = bones.RightToeBase.getWorldPosition(new THREE.Vector3()).distanceTo(target);
    assert.ok(gap < .2, `size ${size}: ${gap}`);
  }
});
