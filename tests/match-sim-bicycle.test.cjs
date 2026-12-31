const test = require('node:test');
const assert = require('node:assert/strict');
const { aerialFixture } = require('./support/aerial.cjs');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { bicycleCareer } = require('./support/bicycle-career.cjs');
const LEG_JOINTS = require('../src/data/match-sim-leg-joints.json');

function incoming(direction, { skill = 95, pressured = false, miss = false } = {}) {
  const fixture = aerialFixture({ direction, bicycle: true });
  const { simulation, player } = fixture;
  player.attributes.technique = skill;
  player.attributes.finishing = skill;
  player.attributes.dribbling = skill;
  // Descending cross reaches the back-facing striker after one genuine take-off window.
  Object.assign(simulation.ball, { position: { x: player.position.x + 3.6 * direction, y: player.position.y + (miss ? 2 : 0) },
    height: 3.15, verticalVelocity: -2, velocity: { x: -8 * direction, y: 0 } });
  if (pressured) simulation.teams[1].players[3].position = { x: player.position.x + 1.2 * direction, y: player.position.y };
  return fixture;
}

function runUntil(fixture, predicate, limit = 20) {
  for (let i = 0; i < limit; i++) {
    fixture.api.stepSimulation(fixture.simulation);
    if (predicate(fixture.simulation.events)) return;
  }
}

function contactFrames(fixture, game) {
  const { simulation } = fixture;
  let previous = game.api.captureSimulationFrame(simulation), prep, hit, current;
  for (let i = 0; i < 10 && !hit; i++) {
    fixture.api.stepSimulation(simulation);
    current = game.api.captureSimulationFrame(simulation);
    prep = simulation.events.find(event => event.type === 'bicyclePreparation');
    hit = simulation.events.find(event => event.type === 'aerialContact' && event.kind === 'bicycle');
    if (!hit) previous = current;
  }
  return { previous, current, prep, hit };
}

function verifyRecovery(fixture, scene, { play, actor, hit }) {
  const before = plain(fixture.api.snapshotSimulation(fixture.simulation));
  for (const elapsed of [.3, .65, 1.1, 1.8]) {
    scene.actors.apply({ ...play, physicsTime: hit.time + elapsed });
    assert.deepEqual([actor.model.position.x, actor.model.position.z], [actor.pos.x, actor.pos.z]);
  }
  assert.ok(actor.bones.Hips.getWorldPosition(new scene.THREE.Vector3()).y > .75, 'returns upright');
  assert.deepEqual(plain(fixture.api.snapshotSimulation(fixture.simulation)), before);
}

for (const direction of [-1, 1]) {
  test(`an eligible striker prepares then redirects the actual cross overhead, direction ${direction}`, () => {
    const fixture = incoming(direction), { simulation, player } = fixture;
    runUntil(fixture, events => events.some(e => e.type === 'bicyclePreparation'));
    const prep = simulation.events.find(event => event.type === 'bicyclePreparation');
    assert.ok(prep, 'the take-off is recorded before touching the ball');
    assert.equal(simulation.events.some(event => event.type === 'shot'), false);
    const saved = fixture.api.restoreSimulation(JSON.parse(JSON.stringify(fixture.api.snapshotSimulation(simulation))));
    for (let i = 0; i < 8; i++) { fixture.api.stepSimulation(simulation); fixture.api.stepSimulation(saved); }
    assert.deepEqual(plain(fixture.api.readSimulation(simulation)), plain(fixture.api.readSimulation(saved)));
    const hit = simulation.events.find(event => event.type === 'aerialContact' && event.kind === 'bicycle');
    const shot = simulation.events.find(event => event.type === 'shot' && event.style === 'bicycle');
    assert.ok(hit && shot, 'a real overhead shot must be emitted');
    assert.ok(hit.time > prep.time);
    assert.deepEqual(plain(shot.fromPos), plain(hit.fromPos));
    assert.equal(shot.height, hit.height);
    assert.ok(shot.height > 1.45);
    assert.ok(player.duel.state === 'grounded' || simulation.tick >= player.duel.untilTick);
  });

  test(`actual rig performs the prepared take-off, overhead contact and landing with fixed horizontal root, direction ${direction}`, async () => {
    const fixture = incoming(direction), { player } = fixture;
    const game = loadGame({ quiet: true }), scene = await sceneFixture();
    const { previous, current, prep, hit } = contactFrames(fixture, game);
    assert.ok(prep && hit);
    const play = game.api.sampleSimulationScene({ previousFrame: previous, frame: current, accumulatorSeconds: hit.time - previous.physicsTime });
    scene.actors.apply(play);
    const actor = scene.runtime.players.find(candidate => candidate.id === player.id);
    const target = new scene.THREE.Vector3(hit.fromPos.x, hit.height + .11, hit.fromPos.y);
    const foot = actor.bones.RightToeBase.getWorldPosition(new scene.THREE.Vector3());
    console.log(`actual bicycle boot gap direction ${direction}: ${foot.distanceTo(target).toFixed(6)} m`);
    assert.ok(foot.distanceTo(target) < .3, `world-space boot gap ${foot.distanceTo(target)}`);
    assert.ok(actor.bones.LeftToeBase.getWorldPosition(new scene.THREE.Vector3()).y < foot.y - .35, 'the support leg scissors below the striking boot');
    assert.ok(new scene.THREE.Vector3().copy(play.ball.position).distanceTo(target) < 1e-8, 'the rendered incoming ball meets the true contact');
    const hips = actor.bones.Hips.getWorldPosition(new scene.THREE.Vector3());
    const head = actor.bones.Head.getWorldPosition(new scene.THREE.Vector3());
    assert.ok(hips.y > 1.05, 'player actually lifts off');
    assert.ok(Math.abs(head.y - hips.y) < .45, 'the body is across the air, not upright');
    assert.deepEqual([actor.model.position.x, actor.model.position.z], [actor.pos.x, actor.pos.z]);
    verifyRecovery(fixture, scene, { play, actor, hit });
  });
}

test('lack of skill, close pressure and a cross outside actual reach do not produce a staged overhead shot', () => {
  for (const options of [{ skill: 30 }, { pressured: true }, { miss: true }]) {
    const fixture = incoming(1, options);
    for (let i = 0; i < 9; i++) fixture.api.stepSimulation(fixture.simulation);
    assert.equal(fixture.simulation.events.some(event => event.type === 'shot' && event.style === 'bicycle'), false);
  }
});

// The player's taps come while the ball is on its way.
const TAPPED_BEFORE_SECONDS = 0.3;

function hasBicycle(direction, { manual, taps = 0 }) {
  const { game, controller, player, simulation } = bicycleCareer(direction, manual ? TAPPED_BEFORE_SECONDS : 0);
  game.api.resumeLive();
  Object.assign(controller, { manual, selectedId: player.id });
  for (let tick = 0; tick < 14; tick++) game.api.stepDerby(controller, tick === 0 && taps ? { tapped: { action: 'shot', count: taps, secondsAgo: 0 } } : {});
  return simulation.events.some(event => event.type === 'shot' && event.style === 'bicycle');
}

for (const direction of [-1, 1]) test(`career entry uses the shared physical bicycle, in player mode only for two taps, direction ${direction}`, () => {
  assert.deepEqual([{ manual: false }, { manual: true, taps: 2 }, { manual: true, taps: 1 }, { manual: true }].map(mode => hasBicycle(direction, mode)), [true, true, false, false]);
});

test('a defender arriving during take-off can intercept the same cross before the striker', () => {
  const fixture = incoming(1), { simulation, player } = fixture;
  fixture.api.stepSimulation(simulation);
  assert.ok(simulation.events.some(event => event.type === 'bicyclePreparation'));
  const defender = simulation.teams[1].players[3];
  defender.position = { x: player.position.x + .7, y: player.position.y };
  defender.target = { ...defender.position };
  for (let tick = 0; tick < 10; tick++) fixture.api.stepSimulation(simulation);
  assert.equal(simulation.events.some(event => event.type === 'shot' && event.style === 'bicycle'), false);
  assert.ok(simulation.events.some(event => event.type === 'aerialContact' && event.fromId === defender.id
    || event.type === 'interception' && event.toId === defender.id), 'the defender really made contact first');
});

const { nightSkillRecording } = require('./support/night-skill-recordings.cjs');

function bicyclePoseAt({api, scene, recording}, time) {
  const index = recording.frames.findIndex(frame => frame.physicsTime >= time);
  const frame = recording.frames[index], previousFrame = recording.frames[Math.max(0,index-1)];
  const play = api.sampleSimulationScene({ frame, previousFrame, accumulatorSeconds: time - previousFrame.physicsTime });
  scene.actors.apply(play);
  const actor = scene.runtime.players.find(candidate => candidate.id === recording.keeperId);
  const bones = Object.fromEntries(Object.entries(actor.bones).map(([name,bone])=>[name,bone.getWorldPosition(new scene.THREE.Vector3())]));
  assert.deepEqual([actor.model.position.x, actor.model.position.z], [actor.pos.x, actor.pos.z]);
  return bones;
}

function strikingKneeAngle(bones) {
  const upper = bones.RightUpLeg.clone().sub(bones.RightLeg);
  const lower = bones.RightFoot.clone().sub(bones.RightLeg);
  return upper.angleTo(lower)*180/Math.PI;
}

for (const direction of [-1,1]) {
  test(`recorded career bicycle has gather, knee swap, extension and supported get-up, direction ${direction}`,async()=>{
    const recording = nightSkillRecording('bicycle',direction), scene=await sceneFixture();
    const {api}=loadGame({quiet:true}), t=recording.contact.time;
    const pose=time=>bicyclePoseAt({api,scene,recording},time);
    const initial=pose(0), gathered=pose(t*.22);
    assert.ok(gathered.Hips.y < initial.Hips.y-.05, 'knees flex in the gather');
    assert.ok(Math.max(gathered.LeftToeBase.y,gathered.RightToeBase.y)<.1,'gather on both planted feet');
    const drive=pose(t*.64);
    assert.ok(drive.LeftToeBase.y-drive.RightToeBase.y>.4,'non-striking knee leads the takeoff');
    const strike=pose(t);
    assert.ok(strike.RightToeBase.y-strike.LeftToeBase.y>.4,'the striking leg overtakes the leading knee');
    assert.ok(strikingKneeAngle(strike)>120,'striking knee extends rather than staying folded');
    const landed=pose(t+.43);
    assert.ok(Math.max(landed.LeftToeBase.y,landed.RightToeBase.y,landed.LeftHand.y,landed.RightHand.y)<.15,'feet and hands support the folded landing');
    const seated=pose(t+.84);
    assert.ok(seated.Head.y-landed.Head.y>.5 && seated.Hips.y<.65,'trunk rises before pelvis to reach a seated position');
    assert.ok(Math.max(seated.LeftToeBase.y,seated.RightToeBase.y)<.15,'feet stay grounded during the rise');
    assert.ok(pose(t+1.4).Hips.y>.85,'stood up again without a world-root jump');
  });
}

async function assertSavedCareerBicycle(direction) {
  const { save, player } = bicycleCareer(direction);
  const { api } = loadGame({ quiet: true, storage: new Map([['msv4',save]]) });
  const simulation = api.M.simulation, scene = await sceneFixture();
  assert.equal(api.M.fieldView,'3d');
  assert.equal(api.M.pause,true);
  api.resumeLive();
  for(let tick=0;tick<5;tick++) api.advanceExperimentalPlayback(.1,{maxSteps:1});
  const hit = simulation.events.find(event => event.type === 'aerialContact' && event.kind === 'bicycle');
  assert.ok(hit,'the restored real match decided a bicycle kick');
  // The live career painter suppresses the legacy default goal celebration on
  // all frames, not just frames occupied by the separate goal director.
  const frame = api.sampleSimulationScene(api.M.simulationPlayback,{immediate:true});
  const picture = api.careerScenePicture(frame,null);
  scene.actors.apply(picture);
  const actor = scene.runtime.players.find(candidate=>candidate.id===player.id);
  assert.ok(actor.sceneBicycle, 'actual live career picture retains the bicycle cue');
  assert.ok(actor.bones.RightToeBase.getWorldPosition(new scene.THREE.Vector3()).y > 1,'the striking boot is visibly airborne in the real career');
  scene.actors.apply(api.careerScenePicture(frame,{frame}));
  assert.equal(actor.sceneBicycle,null,'a real goal cutaway still suppresses the unrelated bicycle cue');
}

for(const direction of [-1,1]) test(`restored live career picture presents the bicycle, direction ${direction}`,()=>assertSavedCareerBicycle(direction));

function restoredBicycleSequence(direction) {
  const {game: prepared, player}=bicycleCareer(direction,.13);
  prepared.api.M.speed=.5; prepared.api.save();
  const {api}=loadGame({quiet:true,storage:new Map([['msv4',prepared.storage.get('msv4')]])});
  const simulation=api.M.simulation, frames=[api.captureSimulationFrame(simulation)];
  api.resumeLive();
  for(let tick=0;tick<50;tick++){
    api.advanceExperimentalPlayback(.1,{maxSteps:1});
    frames.push(api.captureSimulationFrame(simulation));
  }
  const hit=simulation.events.find(e=>e.type==='aerialContact'&&e.kind==='bicycle');
  assert.ok(hit);
  return {api,frames,hit,id:player.id};
}

function liveLegQuaternions(sequence, scene, time) {
  const {api,frames,id}=sequence, index=frames.findIndex(f=>f.physicsTime>=time);
  const frame=frames[index], previousFrame=frames[Math.max(0,index-1)];
  const sample=api.sampleSimulationScene({frame,previousFrame,accumulatorSeconds:time-previousFrame.physicsTime});
  scene.actors.apply(api.careerScenePicture(sample,null));
  const actor=scene.runtime.players.find(p=>p.id===id);
  if(time < sequence.hit.time+1.30) assert.ok(actor.sceneBicycle,'the actual career presentation is the active overhead cue');
  return { joints:turnsOf(actor,bone=>bone.quaternion.clone()), seen:turnsOf(actor,bone=>fromHips(actor,bone)) };
}

// The boot that kicks goes round the fastest.
const SPUN_RADIANS=.55;
const LEG_BONES=['LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'];
const turnsOf=(actor,read)=>Object.fromEntries(LEG_BONES.map(name=>[name,read(actor.bones[name])]));

// The run was recorded with some of the turn of a leg in its knee. A boot that is set down has all of it in the hip, which looks the same.
function fromHips({bones}, bone) {
  const turn=bone.quaternion.clone();
  for(let above=bone.parent;above!==bones.Hips;above=above.parent) turn.premultiply(above.quaternion);
  return turn;
}

// Where the hip stops short of the recorded kick the ankle gives a little to the side, as far as a man's does.
const PLAY_RADIANS = { Leg: .035, Foot: Math.max(...LEG_JOINTS.ankle.tilted) * Math.PI / 180 };

function hingeBounds(name, rotation) {
  const twist=2*Math.asin(Math.min(1,Math.hypot(rotation.y,rotation.z)));
  assert.ok(twist<PLAY_RADIANS[name.endsWith('Foot')?'Foot':'Leg'],`${name} is a knee/ankle hinge, not a twist (${twist} radians)`);
  const pitch=Math.atan2(2*rotation.x*rotation.w,1-2*rotation.x**2)*180/Math.PI;
  if(name.endsWith('Foot')) assert.ok(pitch>=-33&&pitch<=42,`${name} ankle flexion ${pitch}°`);
  else assert.ok(pitch>=-3&&pitch<=150,`${name} knee flexion ${pitch}°`);
}

function assertLiveBicycleAnatomy(previous, next, fullyWeighted) {
  for(const name of LEG_BONES){
    if(fullyWeighted&&!name.endsWith('UpLeg')) hingeBounds(name,next.joints[name]);
    if(previous) assert.ok(previous.seen[name].angleTo(next.seen[name])<SPUN_RADIANS,`${name} spun between 60 Hz samples`);
  }
}

for (const direction of [-1,1]) test(`live career bicycle knees and boots stay anatomical across the complete reciprocal scissor, direction ${direction}`,async()=>{
  const sequence=restoredBicycleSequence(direction), scene=await sceneFixture();
  let previous;
  for(let time=1/60;time<=sequence.hit.time+1.39;time+=1/60){
    const next=liveLegQuaternions(sequence,scene,time);
    assertLiveBicycleAnatomy(previous,next,time>=.13&&time<=sequence.hit.time+1.23);
    previous=next;
  }
});
