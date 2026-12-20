const test = require('node:test');
const assert = require('node:assert/strict');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { KEEPER_SCENARIOS, recordKeeperScenario } = require('./support/keeper-recordings.cjs');
const { loadGame } = require('./support/game.cjs');

function sampleAt(api, frames, time) {
  const index = frames.findIndex(frame => frame.physicsTime >= time - 1e-9);
  const current = frames[Math.max(0,index)], previous = frames[Math.max(0,index-1)];
  return api.sampleSimulationScene({ frame:current, previousFrame:previous, accumulatorSeconds:time-previous.physicsTime });
}

async function recordedSave(options) {
  const recording = recordKeeperScenario(options);
  const save = recording.events.find(event=>event.type==='save');
  assert.ok(save, 'fixture resolves a real save');
  const time=save.physicsTime??save.time;
  const scene=await sceneFixture(), api=loadGame({quiet:true}).api;
  const ball=new scene.THREE.Object3D(),camera=new scene.THREE.PerspectiveCamera();
  const replay=scene.api.createSimulationReplay(scene.runtime,ball,camera);
  for (let i=0;i<=Math.ceil((time+.85)*30);i++){
    const frame=sampleAt(api,recording.frames,i/30);
    scene.actors.apply(frame);ball.position.copy(frame.ball.position);replay.record(frame);
  }
  const contact=new scene.THREE.Vector3(save.toPos.x,save.height+.11,save.toPos.y);
  return {scene,ball,replay,save,time,contact,frame:sampleAt(api,recording.frames,time)};
}

function gloveGap(actor, ball, THREE) {
  return Math.min(...['LeftHand','RightHand'].map(side=>actor.bones[side].getWorldPosition(new THREE.Vector3()).distanceTo(ball.position)));
}

test('keeper replay visits the actual save point and a glove reaches the ball, in both goal directions',async()=>{
  for(const options of KEEPER_SCENARIOS.filter(item=>item.label!=='miss-low-left')){
    const {scene,ball,replay,save,time,contact,frame}=await recordedSave(options);
    assert.ok(new scene.THREE.Vector3().copy(frame.ball.position).distanceTo(contact)<.025,'live ball interpolation preserves the save contact');
    assert.equal(replay.start(),true);
    const {start,end}=replay.metadata, fraction=(time-start)/(end-start);
    replay.seek(fraction,844/390);
    const actor=scene.runtime.players.find(player=>player.id===save.fromId);
    assert.ok(ball.position.distanceTo(contact)<.055,`${options.label}: recorded ball reaches the actual contact point (${ball.position.distanceTo(contact)}m)`);
    assert.ok(gloveGap(actor,ball,scene.THREE)<.23,`${options.label}: a real glove reaches the ball (${gloveGap(actor,ball,scene.THREE)}m)`);
    const root=actor.model.position.clone(), first=actor.bones.LeftHand.getWorldPosition(new scene.THREE.Vector3());
    replay.seek(.1,844/390);replay.seek(.9,844/390);replay.selectCamera('goal',844/390);replay.seek(fraction,844/390);
    assert.equal(Math.sign(replay.metadata.direction), Math.sign(contact.x), options.label + ': chooses the defended goal');
    assert.ok(cameraBehindContact(replay,contact), options.label + ': camera stays behind the actual goal');
    assert.ok(actor.model.position.distanceTo(root)<1e-6,'the engine root remains fixed across scrubs');
    assert.ok(first.distanceTo(actor.bones.LeftHand.getWorldPosition(new scene.THREE.Vector3()))<1e-5,'scrubbing is deterministic');
    checkSaveMotion({scene,replay,actor,time,label:options.label});
    replay.stop();
  }
});

function checkSaveMotion({scene,replay,actor,time,label}) {
  const {start,end}=replay.metadata;
  const bones=['Hips','LeftHand','RightHand'];
  let previous, maximum=0, atMax=0, bone=0;
  for(let i=0;i<=48;i++){
    const at=time-.25+i/60;
    replay.seek((at-start)/(end-start),844/390);
    const points=bones.map(name=>actor.bones[name].getWorldPosition(new scene.THREE.Vector3()));
    if(previous) points.forEach((point,index)=>{const distance=point.distanceTo(previous[index]);if(distance>maximum){maximum=distance;atMax=at;bone=index;}});
    previous=points;
  }
  assert.ok(maximum<.38,`${label}: continuous save movement: maximum 60 fps displacement ${maximum}m at ${atMax-time}s, ${bones[bone]}`);
}

function cameraBehindContact(replay, contact) {
  return Math.sign(contact.x) * replay.camera.position.x > 52.5;
}
