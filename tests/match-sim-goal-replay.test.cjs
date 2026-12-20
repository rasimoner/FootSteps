const test = require('node:test');
const assert = require('node:assert/strict');
const { sceneFixture, loadScene } = require('./support/simulation-scene.cjs');

test('first skip plays this goal exactly once, separate from an automatic star', async () => {
  const { createGoalReplaySequence } = await loadScene();
  const launches = [];
  const sequence = createGoalReplaySequence(goal => { launches.push(goal.time); return true; });
  const goal = { type: 'goal', time: 10 };
  const frame = { phase: 'goal', physicsTime: 10.3, contacts: [goal] };
  sequence.observe(frame, { allowed: true, recorded: true });
  assert.equal(sequence.canSkip, true);
  assert.deepEqual(launches, []);
  sequence.skip();
  assert.deepEqual(launches, [10]);
  assert.equal(sequence.canSkip, false);
  assert.equal(sequence.consumed(frame), true);
  sequence.observe({ ...frame, physicsTime: 11.9 }, { allowed: true, recorded: true });
  sequence.skip();
  assert.deepEqual(launches, [10]);
  sequence.observe({ ...frame, physicsTime: 21.9, contacts: [{ ...goal, time: 20 }] }, { allowed: true, recorded: true });
  assert.deepEqual(launches, [10, 20]);
});

test('goal presentations do not interrupt fast-forward or reopen on stale recordings', async () => {
  const { createGoalReplaySequence } = await loadScene();
  const sequence = createGoalReplaySequence(() => assert.fail('unexpected replay'));
  const frame = { phase: 'goal', physicsTime: 10.4, contacts: [{ type: 'goal', time: 10 }] };
  sequence.observe(frame, { allowed: false, recorded: true });
  assert.equal(sequence.canSkip, false);
  sequence.observe({ ...frame, phase: 'playing' }, { allowed: true, recorded: true });
  sequence.skip();
  assert.equal(sequence.canSkip, false);
  sequence.observe({ ...frame, physicsTime: 11.9 }, { allowed: true, recorded: false });
  assert.equal(sequence.canSkip, false);
});

test('goal replay ends at the goal line, not at the reset ball on the centre spot', async () => {
  const scene = await sceneFixture();
  const ball = new scene.THREE.Object3D();
  const camera = new scene.THREE.PerspectiveCamera();
  const replay = scene.api.createSimulationReplay(scene.runtime, ball, camera);
  const goal = { type: 'goal', teamId: 'user', fromId: 'star', time: 2, toPos: { x: 52.5, y: 1 }, height: 0.3 };
  for (let tick = 0; tick <= 30; tick++) {
    const time = tick / 10;
    scene.runtime.S.t = time;
    ball.position.x = time < 2 ? 30 + tick : 0;
    replay.record({ physicsTime: time, contacts: time < 2 ? [] : [goal] });
  }
  assert.equal(replay.canStartGoal(goal), true);
  assert.equal(replay.startGoal(goal), true);
  assert.equal(replay.metadata.type, 'goal');
  replay.advance(10, 1.5);
  assert.equal(ball.position.x, 52.5);
  replay.stop();
  assert.equal(ball.position.x, 0);
});

test('seeking a goal replay in either direction moves the recorded pose and resumes from there', async () => {
  const scene = await sceneFixture(), ball = new scene.THREE.Object3D(), camera = new scene.THREE.PerspectiveCamera();
  const replay = scene.api.createSimulationReplay(scene.runtime, ball, camera);
  const goal = { type:'goal', teamId:'user', fromId:'star', time:2, toPos:{ x:52.5, y:1 }, height:0.3 };
  for (let tick=0; tick<=20; tick++) {
    scene.runtime.S.t = tick/10;
    ball.position.x = 30 + tick;
    replay.record({ physicsTime:tick/10, contacts:tick===20 ? [goal] : [] });
  }
  assert.ok(replay.startGoal(goal));
  replay.seek(1.5,1.5);
  assert.equal(replay.complete,true);
  assert.equal(ball.position.x,52.5);
  replay.seek(-.5,1.5);
  assert.equal(replay.metadata.time,replay.metadata.start);
  assert.ok(ball.position.x<52.5);
  replay.seek(.5,1.5);
  const selected=replay.metadata.time;
  replay.advance(.1,1.5);
  assert.ok(replay.metadata.time>selected && !replay.complete);
  replay.stop();
  assert.equal(ball.position.x,50);
});

test('changing replay camera keeps the frame and chooses the correct goal at either end', async () => {
  const scene = await sceneFixture();
  for (const direction of [-1,1]) {
    const ball = new scene.THREE.Object3D(), camera = new scene.THREE.PerspectiveCamera();
    const replay = scene.api.createSimulationReplay(scene.runtime, ball, camera);
    const goal = { type:'goal', teamId:'user', fromId:'star', time:2, toPos:{x:52.5*direction,y:1}, height:.3 };
    for (let tick=0; tick<=20; tick++) {
      scene.runtime.S.t=tick/10;
      ball.position.x=(30+tick)*direction;
      replay.record({ physicsTime:tick/10, contacts:tick===20?[goal]:[] });
    }
    assert.ok(replay.startGoal(goal));
    replay.seek(.4,390/844);
    const time = replay.metadata.time, frame = ball.position.clone(), broadcast = camera.position.clone();
    assert.equal(replay.selectCamera('player',390/844),true);
    assert.ok(direction*(frame.x-camera.position.x)>0);
    assert.equal(replay.selectCamera('goal',390/844),true);
    assert.ok(direction*camera.position.x>52.5);
    assert.equal(replay.metadata.time,time);
    assert.deepEqual(ball.position,frame);
    assert.equal(replay.selectCamera('broadcast',390/844),true);
    assert.deepEqual(camera.position,broadcast);
  }
});

test('player camera stays behind the recorded body when the player faces across the pitch',async()=>{
  const {api,THREE}=await sceneFixture(), camera=new THREE.PerspectiveCamera();
  const star=new THREE.Vector3(30,0,5), ball=new THREE.Vector3(31,.11,3);
  const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
  api.poseRecordedReplayCamera(camera,{star,ball,aspect:1.5,direction:1,view:'player',rotation});
  assert.ok(camera.position.z>star.z);
});

test('manual replay uses the recorded goal crossing even after a side change', async () => {
  const scene = await sceneFixture();
  for (const direction of [-1, 1]) {
    const camera = new scene.THREE.PerspectiveCamera(), ball = new scene.THREE.Object3D();
    const replay = scene.api.createSimulationReplay(scene.runtime, ball, camera);
    const goal = { type:'goal', teamId:'user', fromId:'star', time:2, toPos:{x:52.5*direction,y:1}, height:.3 };
    for (let tick=0; tick<=20; tick++) {
      scene.runtime.S.t = tick/10;
      ball.position.x = (30+tick)*direction;
      replay.record({ physicsTime:tick/10, players:[{teamId:'user',id:'star',direction:-direction}], contacts:tick===20?[goal]:[] });
    }
    assert.ok(replay.start());
    assert.equal(replay.selectCamera('goal',1.5),true);
    assert.ok(direction*camera.position.x>52.5);
    replay.seek(.95,390/844);
    assert.ok(direction*camera.position.x>52.5);
    replay.stop();
  }
});
