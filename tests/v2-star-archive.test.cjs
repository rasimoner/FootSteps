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
  assert.deepEqual(plain(loaded.api.S.highlights[0].recording), clip);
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
  assert.match(g.html(), /Kaydedilmiş 2D maç tekrarı/);
  assert.match(g.html(), /data-recorded-pitch/);
  assert.equal(g.api.validStarRecording({ ...clip, frames: [clip.frames[0]] }), false);
  assert.equal(g.api.validStarRecording({ ...clip, version: 100 }), false);
  g.api.recordNewMoves(g.api.S.players[3], ['rainbow']);
  g.api.showHighlightArchive({});
  assert.match(g.html(), /Hareket gösterimi/);
});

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
