const test = require('node:test');
const assert = require('node:assert/strict');
const { nightSkillRecording } = require('./support/night-skill-recordings.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { loadGame } = require('./support/game.cjs');

function sceneFrame(record, time) {
  const index = record.frames.findIndex(frame => frame.physicsTime >= time);
  const current = record.frames[index], previous = record.frames[Math.max(0, index - 1)];
  const api = loadGame({ quiet: true }).api;
  return api.careerScenePicture(api.sampleSimulationScene({ frame: current, previousFrame: previous, accumulatorSeconds: time - previous.physicsTime }), null);
}

async function poseTurn(record, scene, time) {
  const frame = sceneFrame(record, time);
  scene.actors.apply(frame);
  const actor = scene.runtime.players.find(candidate => candidate.id === record.keeperId);
  assert.equal(actor.model.position.x, frame.players.find(player => player.id === record.keeperId).position.x);
  return actor;
}

for (const direction of [-1, 1]) test('the flair turn has a dedicated backswing and support boot, direction ' + direction, async () => {
  const record = nightSkillRecording('flairnutmeg', direction), scene = await sceneFixture();
  const actor = await poseTurn(record, scene, .4);
  assert.match(actor.act.name, /^flairHeelPivot/);
  assert.match((await poseTurn(record, scene, record.contact.time)).act.name, /^flairHeelPivot/);
  const heights = ['Left', 'Right'].map(side => actor.bones[side + 'ToeBase'].getWorldPosition(new scene.THREE.Vector3()).y);
  assert.ok(Math.min(...heights) < .15, 'the supporting boot is on the turf');
  const completion = record.frames.find(frame => frame.contacts.some(event => event.type === 'skill' && event.kind === 'flairnutmeg'));
  assert.ok(completion);
  assert.notEqual((await poseTurn(record, scene, completion.physicsTime)).act?.name, 'pass', 'completion never restarts an unrelated pass clip');
});

for (const direction of [-1, 1]) test('the receiving player anticipates, bends and follows through into the turn, direction ' + direction, async () => {
  const record = nightSkillRecording('pirouette', direction), scene = await sceneFixture();
  assert.equal(record.frames[0].ball.receivingTurnIntent.playerId, record.keeperId);
  assert.match((await poseTurn(record, scene, 0)).act.name, /^receivingPivot/);
  const actor = await poseTurn(record, scene, record.contact.time);
  assert.match(actor.act.name, /^receivingPivot/);
  const heights = ['Left', 'Right'].map(side => actor.bones[side + 'ToeBase'].getWorldPosition(new scene.THREE.Vector3()).y);
  assert.ok(Math.min(...heights) < .15, 'the pivot uses a grounded boot');
  assert.match((await poseTurn(record, scene, .3)).act.name, /^receivingPivot/);
  assert.ok(!(await poseTurn(record, scene, 1.2)).act?.name?.startsWith('receivingPivot'), 'the contact action hands off to locomotion');
});
