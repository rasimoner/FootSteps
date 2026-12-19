const test = require('node:test');
const assert = require('node:assert/strict');
const { labFixture, plain } = require('./support/lab.cjs');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

function freeKick(position, direction = 1, skill = 90) {
  const { api, input } = labFixture({ seed: 73 }); input.match = false;
  input.teams.forEach((team, index) => { team.direction = index ? -direction : direction; });
  const simulation = api.createSimulation(input), owner = simulation.teams[0].players.at(-1);
  owner.position = { ...position }; owner.attributes.technique = owner.attributes.finishing = owner.attributes.composure = skill;
  api.beginSimulationRestart(simulation, { kind: 'freeKick', teamId: 'home', position, taker: owner });
  return { api, simulation, owner };
}

function untilRelease(fixture) {
  let runup = false;
  for (let tick = 0; tick < 1500 && fixture.simulation.ball.restart; tick++) {
    fixture.api.stepSimulation(fixture.simulation);
    runup ||= fixture.simulation.ball.restart?.stage === 'runup';
  }
  assert.equal(fixture.simulation.ball.restart, null);
  return runup;
}

for (const direction of [-1, 1]) {
  test(`a close free kick uses a real run-up, legal wall and physical shot towards ${direction}`, () => {
    const fixture = freeKick({ x: 27 * direction, y: 1 }, direction), { api, simulation, owner } = fixture;
    const spot = { ...simulation.ball.position };
    assert.equal(untilRelease(fixture), true);
    const release = simulation.events.find(e => e.type === 'freeKick'), shot = simulation.events.find(e => e.type === 'shot');
    assert.ok(shot, 'a suitable close free kick is no longer always a short pass');
    assert.equal(release.kind, 'direct'); assert.equal(shot.restartKind, 'freeKick');
    assert.ok(release.nearestOpponentDistance >= 9.15);
    assert.deepEqual(plain(shot.fromPos), spot);
    assert.ok(Math.hypot(owner.position.x - spot.x, owner.position.y - spot.y) < .8);
    const flight = api.predictSimulationBall(simulation.ball, .3);
    assert.ok(flight.height > 1 && flight.position.x * direction > spot.x * direction);
    const keeper = simulation.teams[1].players.find(p => p.slot === 'GK');
    assert.equal(keeper.keeper.shotIndex, simulation.ball.shot.eventIndex);
  });
}

test('long, narrow-angle and low-skill free kicks retain football alternatives', () => {
  for (const [position, skill] of [[{x:-10,y:0},90],[{x:43,y:30},90],[{x:25,y:0},25]]) {
    const fixture = freeKick(position, 1, skill); untilRelease(fixture);
    assert.equal(fixture.simulation.events.some(e => e.type === 'shot'), false);
    assert.ok(fixture.simulation.events.some(e => e.type === 'pass'));
  }
});

test('a save in the run-up resumes the exact same free kick without another random outcome', () => {
  const fixture = freeKick({x:26,y:2});
  for (let i=0;i<1500 && fixture.simulation.ball.restart?.stage!=='runup';i++) fixture.api.stepSimulation(fixture.simulation);
  assert.equal(fixture.simulation.ball.restart?.stage, 'runup');
  const restored = fixture.api.restoreSimulation(fixture.api.snapshotSimulation(fixture.simulation));
  untilRelease(fixture); untilRelease({api:fixture.api,simulation:restored});
  assert.deepEqual(plain(fixture.api.readSimulation(restored)), plain(fixture.api.readSimulation(fixture.simulation)));
});

test('the actual free-kick setup uses the legacy shooter-wall-goal camera in both aspects', async () => {
  const fixture = freeKick({x:27,y:2}), scene = await sceneFixture();
  fixture.api.stepSimulation(fixture.simulation);
  const frame = loadGame({quiet:true}).api.sampleSimulationScene({ frame: loadGame({quiet:true}).api.captureSimulationFrame(fixture.simulation) }, { immediate:true });
  const camera = scene.api.simulationCameraShot(frame, 'auto');
  assert.equal(camera.mode, 'shot');
  assert.ok(camera.a && camera.b);
  for(const aspect of [390/844,844/390]) {
    const perspective = new scene.THREE.PerspectiveCamera();
    scene.api.createSimulationCamera(perspective).update(frame,0,{aspect,mode:'auto'});
    perspective.updateMatrixWorld(true);
    for(const point of scene.api.simulationCameraPoints(frame)) {
      const projected = point.clone().project(perspective);
      assert.ok(Math.abs(projected.x)<1 && Math.abs(projected.y)<1);
    }
  }
});

test('the reacting wall actually blocks a high ball inside its jumping body and leaves a low gap', () => {
  const { api } = labFixture();
  const player = { position:{x:0,y:0}, duel:{wallJump:{start:0}} };
  const motion = { before:{position:{x:-1,y:0},velocity:{x:20,y:0},height:2,verticalVelocity:0},
    after:{position:{x:1,y:0}},seconds:.1,startTime:.25,radius:.72 };
  assert.equal(api.simulationContactFraction({...player,duel:{}},{x:0,y:0},motion),null);
  assert.ok(api.simulationContactFraction(player,{x:0,y:0},motion)!=null);
  const low = {...motion,before:{...motion.before,height:0}};
  assert.equal(api.simulationContactFraction(player,{x:0,y:0},low),null);
});

test('the actual taker boot meets the real released ball without moving the root', async () => {
  const fixture = freeKick({x:27,y:1}), scene = await sceneFixture(), game = loadGame({quiet:true});
  untilRelease(fixture);
  const frame = game.api.sampleSimulationScene({frame:game.api.captureSimulationFrame(fixture.simulation)},{immediate:true});
  scene.actors.apply(frame);
  const actor = scene.runtime.players.find(p=>p.id===fixture.owner.id), target = new scene.THREE.Vector3().copy(frame.ball.position);
  const gaps = ['Left','Right'].map(side=>actor.bones[side+'ToeBase'].getWorldPosition(new scene.THREE.Vector3()).distanceTo(target));
  assert.ok(Math.min(...gaps)<.2);
  assert.equal(actor.pos.x,fixture.owner.position.x);
});

test('a marginal technician changes the direct decision when defenders close the goal opening',()=>{
 const fixture=freeKick({x:27,y:1},1,64),{api,simulation,owner}=fixture;
 const opponents=simulation.teams[1].players.filter(p=>p.slot!=='GK');
 for(const p of opponents)p.position={x:-30,y:25};
 assert.equal(api.planSimulationRestart(simulation,simulation.ball.restart).kind,'direct');
 opponents.slice(0,4).forEach((p,index)=>p.position={x:36,y:-1.5+index});
 assert.equal(api.planSimulationRestart(simulation,simulation.ball.restart).kind,'short');
 assert.equal(owner.attributes.technique,64);
});

test('an expired wall jump uses ordinary landing-ball contact again',()=>{
 const {api}=labFixture();
 const player={position:{x:0,y:0},duel:{wallJump:{start:0}}};
 const motion={before:{position:{x:-2,y:0},velocity:{x:21,y:0},height:.1,verticalVelocity:-5},after:{position:{x:.1,y:0}},seconds:.1,startTime:10,radius:.72};
 assert.equal(api.simulationContactFraction(player,{x:0,y:0},motion),api.simulationContactFraction({...player,duel:{}},{x:0,y:0},motion));
});

test('manual near free kick frames ball and goal from behind, regardless of attack direction', async () => {
  const scene = await sceneFixture(), game = loadGame({quiet:true});
  for(const direction of [-1,1]) {
    const fixture=freeKick({x:27*direction,y:2},direction,25);
    fixture.api.stepSimulation(fixture.simulation);
    const frame=game.api.sampleSimulationScene({frame:game.api.captureSimulationFrame(fixture.simulation)},{immediate:true});
    assert.equal(frame.ball.restart.delivery.kind,'short','manual camera is independent of the AI choice');
    for(const aspect of [390/844,844/390]) {
      const shot=scene.api.manualFreeKickCameraShot(frame,{teamId:'home',aspect,waiting:true});
      assert.ok((frame.ball.position.x-shot.position.x)*direction>0);
      const camera=new scene.THREE.PerspectiveCamera(shot.fov,aspect,.1,200);
      camera.position.copy(shot.position);camera.lookAt(shot.look);camera.updateMatrixWorld(true);
      for(const point of [frame.ball.position,{x:52.5*direction,y:2.44,z:3.66},{x:52.5*direction,y:0,z:-3.66}]) {
        const projected=new scene.THREE.Vector3().copy(point).project(camera);
        assert.ok(Math.abs(projected.x)<1 && Math.abs(projected.y)<1);
      }
    }
  }
});

test('manual free-kick camera does not trigger for unready, indirect, wide, far or opponent kicks', async () => {
  const {api:scene}=await sceneFixture(), game=loadGame({quiet:true});
  for(const [x,y,teamId,waiting,indirect] of [
    [27,1,'home',false,false],[27,1,'home',true,true],[43,30,'home',true,false],
    [-10,0,'home',true,false],[27,1,'away',true,false],
  ]) {
    const f=freeKick({x,y});f.api.stepSimulation(f.simulation);
    f.simulation.ball.restart.indirect=indirect;
    const frame=game.api.sampleSimulationScene({frame:game.api.captureSimulationFrame(f.simulation)},{immediate:true});
    assert.equal(scene.manualFreeKickCameraShot(frame,{teamId,aspect:2,waiting}),null);
  }
});

test('right and left are camera-relative on a manual free-kick shot toward either goal',()=>{
  for(const direction of [-1,1]) for(const x of [-.75,.75]) {
    const {api,simulation,owner}=freeKick({x:27*direction,y:2},direction);
    const restart=simulation.ball.restart;
    restart.input={action:'shot',careerRestart:true,x,y:0,power:.7};
    api.acquireSimulationBall(simulation,owner);
    api.releaseManualRestart(simulation,owner,restart);
    const shot=simulation.events.at(-1);
    assert.equal(Math.sign(shot.toPos.y),Math.sign(x)*direction);
  }
});

test('return from free-kick view mixes angles, then finishes at the unmodified TV camera',async()=>{
  const {api,THREE}=await sceneFixture();
  const camera=new THREE.PerspectiveCamera(40);
  const transition=api.createFreeKickCameraReturn();
  camera.position.set(20,4,0);
  camera.lookAt(40,1,0);
  transition.capture(camera);
  const tv=()=>{camera.position.set(40,12,24);camera.lookAt(50,1,0);camera.fov=37;};
  tv();assert.equal(transition.apply(camera,.1),true);
  assert.ok(camera.position.x>20&&camera.position.x<40);
  tv();assert.equal(transition.apply(camera,1),false);
  assert.equal(camera.position.x,40);
  assert.equal(camera.fov,37);
});

test('free-kick arrows and camera center share the same goal-line target',async()=>{
  const scene=await sceneFixture(), game=loadGame({quiet:true});
  for(const direction of [-1,1]) {
    const f=freeKick({x:27*direction,y:2},direction);
    f.api.stepSimulation(f.simulation);
    const frame=game.api.sampleSimulationScene({frame:game.api.captureSimulationFrame(f.simulation)},{immediate:true});
    const shot=scene.api.manualFreeKickCameraShot(frame,{teamId:'home',aspect:2,waiting:true,aim:2.5});
    assert.equal(shot.look.x,52.5*direction);
    assert.equal(shot.look.z,2.5*direction);
  }
});

test('falso curves in the air while keeping the selected nominal goal-line target',()=>{
  for(const direction of [-1,1]) for(const curve of [-1,1]){
    const {api,simulation,owner}=freeKick({x:27*direction,y:0},direction);
    const restart=simulation.ball.restart;
    restart.input={action:'shot',careerRestart:true,kind:'placed',power:.8,x:0,y:0,freeKickControl:{aim:2.5,curve}};
    api.acquireSimulationBall(simulation,owner);
    api.releaseManualRestart(simulation,owner,restart);
    const ball=simulation.ball, event=simulation.events.at(-1);
    assert.equal(event.toPos.y,2.5*direction);
    assert.equal(event.style,'placed');
    assert.equal(Math.sign(ball.shot.curveAcceleration),curve*direction);
    const seconds=(event.toPos.x-ball.position.x)/ball.velocity.x;
    const mid=api.predictSimulationBall(ball,seconds/2), end=api.predictSimulationBall(ball,seconds);
    assert.ok(mid.height>0);
    assert.ok(Math.abs(mid.position.y-end.position.y/2)>1);
    assert.ok(Math.abs(end.position.y-event.toPos.y)<2.5,'ordinary shot error still applies');
    const rebound={...ball,shot:{...ball.shot,rebound:true}};
    assert.equal(api.predictSimulationBall(rebound,seconds/2).velocity.y,ball.velocity.y);
  }
});

test('the free-kick follow-through uses the strike spot, not the departing ball', async () => {
  const fixture = freeKick({ x: 27, y: 1 }), scene = await sceneFixture();
  const { api } = loadGame({ quiet: true });
  untilRelease(fixture);
  const frame = api.sampleSimulationScene({ frame: api.captureSimulationFrame(fixture.simulation) }, { immediate: true });
  const shot = frame.contacts.find(event => event.type === 'shot');
  const position = new scene.THREE.Vector3().copy(frame.ball.position);
  const boots = [];
  for (const distance of [0.4, 2]) {
    const isolated = await sceneFixture();
    const next = { ...frame, physicsTime: shot.time + 0.025,
      ball: { ...frame.ball, position: position.clone().add(new scene.THREE.Vector3(distance, 0, 0)) } };
    isolated.actors.apply(next);
    const actor = isolated.runtime.players.find(player => player.id === fixture.owner.id);
    boots.push(actor.bones.RightToeBase.getWorldPosition(new scene.THREE.Vector3()));
  }
  assert.ok(boots[0].distanceTo(boots[1]) < 0.001, 'changing ball flight must not pull the striking foot');
});

test('both attack directions plant the support boot before the shot, even with frequent scene samples', async () => {
  const { api } = loadGame({ quiet: true });
  for (const direction of [-1, 1]) {
    const fixture = freeKick({ x: 27 * direction, y: 2 }, direction);
    const scene = await sceneFixture();
    const frames = freeKickRunupFrames(api, fixture);
    const strikeTime = frames.at(-1).contacts.find(event => event.type === 'shot').time;
    const boots = trackSupportAtContact(scene, { frames, strikeTime, playerId: fixture.owner.id });
    assert.ok(boots.length >= 4);
    for (const boot of boots) assert.ok(boot.y < 0.095, `support boot floats at ${boot.y} m`);
    assert.ok(boots[0].distanceTo(boots.at(-1)) < 0.065, 'support boot should not slide across the grass');
  }
});

function freeKickRunupFrames(api, { api: engine, simulation }) {
  const frames = [];
  for (let steps = 0; steps < 1500 && simulation.ball.restart; steps++) {
    engine.stepSimulation(simulation);
    const stage = simulation.ball.restart?.stage;
    if (stage === 'runup' || !stage) frames.push(api.captureSimulationFrame(simulation));
  }
  return frames.slice(-8).flatMap((frame, index, frames) => sampleFreeKickInterval(api, frame, frames[index - 1]));
}

function sampleFreeKickInterval(api, frame, previousFrame) {
  if (!previousFrame) return [];
  const span = frame.physicsTime - previousFrame.physicsTime, subdivisions = 12;
  return Array.from({ length: subdivisions }, (_, i) => api.sampleSimulationScene({
    previousFrame, frame, accumulatorSeconds: span * (i + 1) / subdivisions,
  }, { immediate: i + 1 === subdivisions }));
}

function trackSupportAtContact(scene, { frames, strikeTime, playerId }) {
  const boots = [];
  for (const frame of frames) {
    scene.actors.apply(frame);
    if (frame.physicsTime < strikeTime - 0.055) continue;
    const actor = scene.runtime.players.find(player => player.id === playerId);
    boots.push(actor.bones.LeftToeBase.getWorldPosition(new scene.THREE.Vector3()));
  }
  return boots;
}
