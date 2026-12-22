const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { loadGame } = require('./support/game.cjs');

function fresh() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73');
  return game;
}

test('career renderer and active snapshot restoration are owned by neutral modules', () => {
  assert.doesNotMatch(readFileSync('src/core/engine/pitch-v73.js', 'utf8'), /export function (paintLivePitch|eventPoint|basePitchPosition)\(/);
  assert.doesNotMatch(readFileSync('src/core/engine/match-support.js', 'utf8'), /export function (restoreActiveMatch|ensureMatchState)\(/);
});

test('V2 pause, render and resume never reset the previous historical renderer state', () => {
  const game = fresh();
  game.run('startLegacyMatch();currentPitchState();setMatch(null);startMatch();pitchState.lastTime=12345;pitchState.active={eventId:123};pitchState.queue=[{gameSecond:456}]');
  const tick = game.run('M.simulation.tick');
  game.run('pauseLive();paintLivePitch();resumeLive()');
  assert.equal(game.run('pitchState.lastTime'), 12345);
  assert.equal(game.run('M.simulation.tick'), tick);
  assert.equal(game.run('M.pause'), false);
  assert.equal(game.run('matchSyncDebug().nextEvent'), null);
  assert.equal(game.run('matchSyncDebug().animationEventId'), null);
  game.run('finalizeMatch()');
  assert.equal(game.run('pitchState.lastTime'), 12345);
  assert.deepEqual(game.json('[pitchState.active.eventId,pitchState.queue[0].gameSecond]'), [123,456]);
});

for (const manual of [false, true]) test(`V2 active record preserves motor, clock, score and ball after reopening (${manual ? 'player' : 'manager'})`, () => {
  const game = fresh();
  game.run(`startMatch();advanceExperimentalSeconds(45);pauseLive();setCareerControl(M,${manual},()=>({}));save()`);
  const snapshot = game.json('[M.simulation.tick,M.simulation.rngState,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball.position,M.simulation.teams.map(t=>t.players.map(p=>[p.id,p.position,p.attributes.fitness]))]');
  const reopened = loadGame({ quiet: true, storage: game.storage });
  reopened.run('restoreActiveMatch();setMatchView("2d");paintLivePitch();setMatchView("3d");paintLivePitch()');
  assert.deepEqual(reopened.json('[M.simulation.tick,M.simulation.rngState,M.matchElapsedSeconds,M.hg,M.ag,M.simulation.ball.position,M.simulation.teams.map(t=>t.players.map(p=>[p.id,p.position,p.attributes.fitness]))]'), snapshot);
});

test('historical active record still resumes under its original engine', () => {
  const game = fresh();
  game.run('startLegacyMatch();resumeLive();advanceLive(3);pauseLive();save()');
  const before = game.json('[M.min,M.hg,M.ag,M.ballOwner,M.rand.state>>>0,M.active]');
  const reopened = loadGame({ quiet: true, storage: game.storage });
  reopened.run('restoreActiveMatch()');
  assert.equal(reopened.run('!!M.experimental'), false);
  assert.deepEqual(reopened.json('[M.min,M.hg,M.ag,M.ballOwner,M.rand.state>>>0,M.active]'), before);
  assert.deepEqual(reopened.json('Array.from({length:5},()=>M.rand())'), game.json('Array.from({length:5},()=>M.rand())'));
});
