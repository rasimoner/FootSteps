const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const plain = value => JSON.parse(JSON.stringify(value));
const setup = () => {
  const g = loadGame({ quiet: true });
  g.run('S=fresh();init();S.matchSalt=73;startMatch()');
  return g;
};
function fixture(g) {
  const { M } = g.api;
  const sim = M.simulation;
  const user = sim.teams.find(t => t.id === 'user'), rival = sim.teams.find(t => t.id === 'opponent');
  return { sim, user, rival, star: user.players.find(p => p.slot === 'ST') };
}
function advance({ g, sim, records }, ticks, inject) {
  for (let n = 0; n < ticks; n++) {
    g.api.advanceSimulationClock(sim);
    sim.ball.position.x += .13;
    if (inject && n === 0) inject();
    records.push(...g.api.observeStarRecording(sim));
  }
}

test('actual numbered frame clip follows a completed user event, never an opponent or observed generic skill', () => {
  const g = setup(), { sim, star, rival } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g, sim, records}, 20);
  advance({g, sim, records}, 1, () => {
    for (const event of [
      { type: 'skill', kind: 'cruyff', observed: true, teamId: 'user', fromId: star.id },
      { type: 'skill', kind: 'elastico', observed: false, teamId: 'opponent', fromId: rival.players[4].id },
      { type: 'skill', kind: 'stepover', observed: false, teamId: 'user', fromId: star.id },
    ]) g.api.emitSimulationEvent(sim, { ...event, fromPos: { ...sim.ball.position } });
  });
  assert.equal(records.length, 0, 'needs post-contact frames');
  advance({g, sim, records}, 14);
  assert.equal(records.length, 1);
  const clip = plain(records[0]), event = sim.events[clip.event.index];
  assertRecording(clip, event, { star, g });
  assert.equal(g.api.observeStarRecording(sim).length, 0, 'duplicate draw must not record');
  g.api.recordCareerStarRecording(clip);
  assert.equal(g.run('S.highlights[0].playerId'), star.id);
  assert.equal(g.run('S.highlights[0].minute'), Math.floor(event.matchTime / 60));
  g.api.save();
  const loaded = loadGame({ quiet: true, storage: g.storage });
  assert.deepEqual(plain(loaded.api.S.highlights[0].recording), plain(g.api.S.highlights[0].recording));
});

function assertRecording(clip, event, { star, g }) {
  assert.equal(clip.event.kind, 'stepover');
  assert.equal(clip.event.playerId, star.id);
  assert.equal(clip.event.time, event.time);
  assert.equal(clip.event.matchTime, event.matchTime);
  assert.ok(clip.frames[0][0] < event.tick);
  assert.ok(clip.frames.at(-1)[0] > event.tick);
  assert.ok(clip.frames.at(-1)[1] > clip.frames[0][1], 'not a prearranged ball trajectory');
  assert.equal(g.api.validStarRecording(clip), true);
}

test('an interrupted or missing pre-roll is not substituted with a fictional clip', () => {
  const g = setup(), { sim, star } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g, sim, records}, 1, () => g.api.emitSimulationEvent(sim, {
    type: 'skill', kind: 'stepover', observed: false, teamId: 'user', fromId: star.id,
  }));
  advance({g, sim, records}, 20);
  assert.equal(records.length, 0);
  advance({g, sim, records}, 1, () => g.api.emitSimulationEvent(sim, {
    type: 'skill', kind: 'cruyff', observed: false, teamId: 'user', fromId: star.id,
  }));
  g.api.discardStarRecording(sim);
  advance({g, sim, records}, 20);
  assert.equal(records.length, 0);
});

test('replay archive preserves stage recipes and validates bounded real clip data', () => {
  const g = setup(), { sim, star } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g, sim, records}, 20);
  advance({g, sim, records}, 1, () => g.api.emitSimulationEvent(sim, { type: 'skill', kind: 'stepover', observed: false, teamId: 'user', fromId: star.id }));
  advance({g, sim, records}, 14);
  const clip = plain(records[0]);
  const h = g.api.recordCareerStarRecording(clip);
  g.api.showHighlightArchive({});
  assert.match(g.html(), /Gerçek maç kaydı/);
  g.api.watchHighlight(h.id);
  assert.match(g.html(), /Kaydedilmiş maç tekrarı/);
  assert.match(g.html(), /3D tekrar/);
  assert.match(g.html(), /data-recorded-pitch/);
  assertArchiveFullReplay(g.html());
  assert.equal(g.api.validStarRecording({ ...clip, frames: [clip.frames[0]] }), false);
  assert.equal(g.api.validStarRecording({ ...clip, version: 100 }), false);
  g.api.recordNewMoves(g.api.S.players[3], ['rainbow']);
  g.api.showHighlightArchive({});
  assert.match(g.html(), /Hareket gösterimi/);
});

function assertArchiveFullReplay(html) {
  assert.match(html, /data-archive-view="3d"/);
  assert.match(html, /data-recorded-pitch[^>]+hidden/);
  assert.match(html, /data-recorded-loading/);
  assert.match(html, /data-recorded-speed/);
  assert.match(html, /data-recorded-close/);
}

test('receiving the ball identifies the receiver, and goalkeeper saves identify the keeper even without teamId', () => {
  const g = setup(), { sim, star, rival, user } = fixture(g), records = [];
  const keeper = user.players.find(p => p.slot === 'GK');
  const attacker = rival.players.find(p => p.slot === 'ST');
  g.api.observeStarRecording(sim);
  advance({g, sim, records}, 20);
  advance({g, sim, records}, 1, () => {
    g.api.emitSimulationEvent(sim, { type: 'firstTouch', style: 'trap', success: true, fromId: attacker.id, toId: star.id });
    g.api.emitSimulationEvent(sim, { type: 'shot', fromId: attacker.id, teamId: 'opponent', penalty: true });
    g.api.emitSimulationEvent(sim, { type: 'save', success: true, onTarget: true, fromId: keeper.id, toId: attacker.id });
  });
  advance({g, sim, records}, 14);
  assert.deepEqual(records.map(r => [r.event.kind, r.event.playerId]), [['trap', star.id], ['pensave', keeper.id]]);
  for (const r of records) assert.ok(g.api.recordCareerStarRecording(r));
});

function prepareRealSkill(g, { sim, star, rival }) {
  const direction = sim.teams.find(t => t.id === 'user').direction;
  const defender = rival.players.at(-1);
  for (const team of sim.teams) for (const player of team.players) {
    player.position = { x: -40 * direction, y: 25 }; player.target = { ...player.position };
  }
  Object.assign(star.attributes, { dribbling: 95, technique: 95, firstTouch: 95, vision: 95 });
  star.position = { x: 30 * direction, y: 0 }; star.heading = direction < 0 ? Math.PI : 0;
  defender.position = { x: 32.8 * direction, y: .4 }; defender.target = { ...defender.position };
  defender.duel.nextTackleTick = 10000;
  g.api.placeSimulationBall(sim, { teamId: star.teamId, ownerId: star.id, position: { x: 30.35 * direction, y: 0 } });
  g.api.forceSimulationDribble(sim, star.id);
  sim.ownerDecision.dribble = { target: { x: 40 * direction, y: 0 }, score: 100 };
  assert.equal(g.api.beginSimulationGroundSkill(sim, star, { kind: 'stepover', defenderId: defender.id }), true);
}

test('live career playback records an actual engine skill in the archive independently of the selected field view', () => {
  const g = setup(), state = fixture(g);
  g.api.M.fieldView = '2d';
  for (let n = 0; n < 25; n++) g.api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
  prepareRealSkill(g, state);
  for (let n = 0; n < 65; n++) g.api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
  const actual = state.sim.events.find(e => e.type === 'skill' && e.kind === 'stepover' && e.observed === false);
  assert.ok(actual, 'the physical move must have happened');
  const recording = g.api.S.highlights.find(h => h.recording?.event.time === actual.time)?.recording;
  assert.ok(recording, 'normal career playback collected the real clip');
  assert.equal(recording.event.playerId, state.star.id);
  assert.equal(g.api.validStarRecording(recording), true);
});

test('global recording budget evicts the oldest real clips without removing old stage recipes', () => {
  const g = setup(), { sim, star } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g, sim, records}, 20);
  advance({g, sim, records}, 1, () => g.api.emitSimulationEvent(sim, { type: 'skill', kind: 'stepover', observed: false, teamId: 'user', fromId: star.id }));
  advance({g, sim, records}, 14);
  const clip = plain(records[0]);
  const list = [{ id: 'old-stage', move: 'rainbow' }, ...Array.from({ length: 30 }, (_, id) => ({ id, recording: clip }))];
  g.api.trimStarRecordings(list);
  assert.equal(list[0].id, 'old-stage');
  assert.ok(list.length <= 21);
  assert.equal(list.at(-1).id, 29);
  assert.ok(list.slice(1).reduce((n, h) => n + JSON.stringify(h.recording).length, 0) <= 240000);
  assert.equal(g.api.validStarRecording({ ...clip, frames: clip.frames.slice(1) }), false);
});

test('observing a physical frame does not change simulation state', () => {
  const g = setup(), { sim } = fixture(g);
  const before = JSON.stringify(sim);
  g.api.observeStarRecording(sim);
  assert.equal(JSON.stringify(sim), before);
});

test('a genuine scorpion save is archived by its own move, not a generic star save', () => {
  const g = setup(), { sim, user, rival } = fixture(g), records = [];
  const keeper = user.players.find(p => p.slot === 'GK'), attacker = rival.players.find(p => p.slot === 'ST');
  g.api.observeStarRecording(sim);
  advance({g, sim, records}, 20);
  advance({g, sim, records}, 1, () => g.api.emitSimulationEvent(sim, { type: 'save', kind: 'scorpion', success: true, onTarget: true, fromId: keeper.id, toId: attacker.id }));
  advance({g, sim, records}, 14);
  assert.equal(records.length, 1);
  assert.equal(records[0].event.kind, 'scorpion');
  assert.equal(g.api.recordCareerStarRecording(records[0]).move, 'scorpion');
});

test('the 3D source contains the exact recorded physics frames and authoritative contact data after reload', () => {
  const g = setup(), state = fixture(g);
  for (let n = 0; n < 25; n++) g.api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
  prepareRealSkill(g, state);
  for (let n = 0; n < 65; n++) g.api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
  const highlight = g.api.S.highlights.find(h => h.recording?.event.kind === 'stepover');
  assert.ok(highlight?.recording.scene, 'real 3D source');
  const frames = plain(g.api.readStarSceneFrames(highlight.recording));
  assert.equal(frames.length, highlight.recording.frames.length);
  const source = frames.find(f => f.tick === highlight.recording.event.tick);
  assert.ok(source.contacts.some(e => e.kind === 'stepover' && e.fromId === state.star.id && !e.observed));
  assert.ok(source.players.every(p => Number.isFinite(p.heading) && p.velocity && p.duel && p.keeper));
  g.api.save();
  const loaded = loadGame({ quiet: true, storage: g.storage });
  assert.deepEqual(plain(loaded.api.readStarSceneFrames(loaded.api.S.highlights.find(h => h.recording?.event.kind === 'stepover').recording)), frames);
});

test('missing or corrupt optional 3D source preserves the valid 2D archive', () => {
  const g = setup(), { sim, star } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g, sim, records},20);
  advance({g, sim, records},1,() => g.api.emitSimulationEvent(sim,{type:'skill',kind:'stepover',observed:false,teamId:'user',fromId:star.id}));
  advance({g, sim, records},14);
  const recording = plain(records[0]);
  recording.scene = { version: 99, data: 'invalid' };
  assert.equal(g.api.validStarRecording(recording), true);
  const list = [{ id:'hl1', recording }];
  g.api.trimStarRecordings(list);
  assert.equal(list.length,1);
  assert.equal(list[0].recording.scene,undefined);
});

test('the regular 3D rig replays the actual stored skill and scrubs to the same pose', async () => {
  const { sceneFixture } = require('./support/simulation-scene.cjs');
  const g = setup(), state = fixture(g);
  for (let n = 0; n < 25; n++) g.api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
  prepareRealSkill(g, state);
  for (let n = 0; n < 65; n++) g.api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
  const recording = g.api.S.highlights.find(h => h.recording?.event.kind === 'stepover').recording;
  const frames = plain(g.api.readStarSceneFrames(recording));
  const scene = await sceneFixture(), ball = new scene.THREE.Object3D(), camera = new scene.THREE.PerspectiveCamera();
  const stage = { runtime: scene.runtime, ball, camera };
  const archive = scene.api.createArchivedStarPlayback(stage, {
    frames, event: plain(recording.event), actors: scene.actors, ballView: { apply: frame => ball.position.copy(frame.ball.position) },
  });
  for (let i = 0; i < frames.length; i++) archive.record(i);
  assert.equal(archive.start(), true);
  const replay = archive.replay;
  assertDeterministicPose(replay, scene.runtime.players.find(player => player.id === state.star.id));
  assert.equal(replay.selectCamera('goal', 390/844), true);
  assert.equal(replay.metadata.kind, 'stepover');
  assert.equal(replay.metadata.start,frames[0].physicsTime);
  assert.equal(replay.metadata.end,frames.at(-1).physicsTime);
});


function assertDeterministicPose(replay, actor) {
  replay.seek(.4,844/390);
  const pose = actor.bones.LeftLeg.quaternion.toArray(), position = actor.model.position.toArray();
  replay.seek(.9,844/390);
  replay.seek(.4,844/390);
  assert.deepEqual(actor.bones.LeftLeg.quaternion.toArray(),pose);
  assert.deepEqual(actor.model.position.toArray(),position);
}

test('bounded decompression rejects an oversized source and the 3D budget drops only old sidecars', () => {
  const g = setup();
  const compressed = g.api.compressSimulationArchive('x'.repeat(10000));
  assert.throws(() => g.api.decompressSimulationArchive(compressed, g.api.SIMULATION_ARCHIVE_ENCODING, 100));
  const list = Array.from({length:5}, (_,i)=>({id:i,recording:{scene:{version:1,data:'Ā'.repeat(140000)}}}));
  g.api.trimStarScenes(list);
  assert.equal(list.length,5);
  assert.equal(list[0].recording.scene,undefined);
  assert.ok(list.at(-1).recording.scene);
});

test('a successful initial Bergkamp touch is not a completed skill and is never archived by itself', () => {
  const g = setup(), { sim, star } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g, sim, records}, 30);
  advance({g, sim, records},1,()=>g.api.emitSimulationEvent(sim,{type:'firstTouch',style:'pirouette',success:true,toId:star.id}));
  advance({g, sim, records},14);
  assert.equal(records.length,0);
});

test('a completed long Bergkamp move includes its real start, post-roll and no duplicate first-touch candidate', () => {
  const g = setup(), { sim, star } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g,sim,records},20);
  const startedAt = sim.time;
  advance({g,sim,records},1,()=>g.api.emitSimulationEvent(sim,{type:'firstTouch',style:'pirouette',success:true,toId:star.id}));
  advance({g,sim,records},26);
  advance({g,sim,records},1,()=>g.api.emitSimulationEvent(sim,{type:'skill',kind:'pirouette',observed:false,teamId:'user',fromId:star.id,startedAt}));
  advance({g,sim,records},12);
  assert.equal(records.length,1);
  const clip = records[0], contact = clip.event;
  assert.equal(contact.startedAt,startedAt);
  assert.ok(clip.frames[0][0] * .1 < startedAt);
  assert.ok(clip.frames.length > 29 && clip.frames.length <= 50);
  assert.equal(clip.frames.at(-1)[0],contact.tick+12);
  assert.equal(g.api.validStarRecording(clip),true);
  assert.ok(g.api.recordCareerStarRecording(clip));
  assert.equal(g.api.validStarRecording({...clip,frames:clip.frames.slice(-29)}),false,'a truncated beginning is invalid');
});

test('missing or out-of-budget real skill starts are not archived as complete', () => {
  const g = setup(), { sim, star } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g,sim,records},80);
  advance({g,sim,records},1,()=>g.api.emitSimulationEvent(sim,{type:'skill',kind:'pirouette',observed:false,teamId:'user',fromId:star.id,startedAt:sim.time-5}));
  advance({g,sim,records},12);
  assert.equal(records.length,0);
  g.api.discardStarRecording(sim); g.api.observeStarRecording(sim);
  advance({g,sim,records},20);
  advance({g,sim,records},1,()=>g.api.emitSimulationEvent(sim,{type:'skill',kind:'flairnutmeg',observed:false,teamId:'user',fromId:star.id,startedAt:sim.time-2.7}));
  advance({g,sim,records},12);
  assert.equal(records.length,0);
  advance({g,sim,records},1,()=>g.api.emitSimulationEvent(sim,{type:'skill',kind:'pirouette',observed:false,teamId:'user',fromId:star.id}));
  advance({g,sim,records},12);
  assert.equal(records.length,0);
});

test('old fixed-window clips remain valid and reloadable without a start-time field', () => {
  const g = setup(), { sim, star } = fixture(g), records = [];
  g.api.observeStarRecording(sim);
  advance({g,sim,records},20);
  advance({g,sim,records},1,()=>g.api.emitSimulationEvent(sim,{type:'skill',kind:'stepover',observed:false,teamId:'user',fromId:star.id}));
  advance({g,sim,records},12);
  const legacy = plain(records[0]); delete legacy.scene;
  assert.equal(legacy.event.startedAt,undefined);
  assert.equal(legacy.frames.length,29);
  assert.equal(g.api.incompleteLegacyStar({...legacy,event:{...legacy.event,kind:'pirouette'}}),true);
  assert.equal(g.api.validStarRecording(legacy),true);
  assert.ok(g.api.recordCareerStarRecording(legacy));
  g.api.save();
  const loaded = loadGame({quiet:true,storage:g.storage});
  assert.deepEqual(plain(loaded.api.S.highlights[0].recording),legacy);
});

test('archive portrait framing keeps the real nearby defender in view without moving recorded actors', async () => {
  const { sceneFixture } = require('./support/simulation-scene.cjs');
  const { api, THREE } = await sceneFixture();
  const frame = { players: [
    {id:1,teamId:'user',position:{x:0,y:0}},
    {id:2,teamId:'opponent',position:{x:2.2,y:.4}},
    {id:3,teamId:'opponent',position:{x:13,y:0}},
  ] };
  assert.equal(api.archivedNearbyOpponent(frame,1),2);
  const camera = new THREE.PerspectiveCamera(50,390/844,.1,200);
  camera.position.set(-1.7,3.6,5); camera.lookAt(0,.6,0); camera.updateMatrixWorld(true);
  const star = new THREE.Vector3(0,0,0), opponent = new THREE.Vector3(2.2,0,.4), ball = new THREE.Vector3(.2,.11,0);
  api.fitArchivedPortraitDuel(camera,{star,opponent,ball,aspect:390/844});
  for (const player of [star,opponent]) {
    const screen = player.clone().add(new THREE.Vector3(0,.9,0)).project(camera);
    assert.ok(Math.abs(screen.x)<.95 && Math.abs(screen.y)<.95);
  }
  assert.deepEqual(star.toArray(),[0,0,0]);
  assert.deepEqual(opponent.toArray(),[2.2,0,.4]);
});
