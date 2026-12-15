const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

test('paper cue is brief and quiet; stars alone get two camera shutters', () => {
  const game = loadGame();
  assert.deepEqual(game.json('transferSigningCues(false).map(cue=>cue.kind)'), ['paper']);
  assert.deepEqual(game.json('transferSigningCues(true).map(cue=>cue.kind)'), ['paper', 'shutter', 'shutter']);
  assert.ok(game.run('transferSigningCues(true).every(cue=>cue.gain < .3 && cue.at + cue.seconds < 1.45)'));
  assert.ok(game.run("transferFoleySamples(48000, transferSigningCues(false)[0]).some(value=>Math.abs(value) > .02)"));
});

test('gesture plays the rendered signing only once and cannot spill to a dismissed screen', async () => {
  const game = loadGame();
  const ctx = game.ctx, calls = [];
  ctx.fakeScreen = { isConnected: true };
  ctx.audioForSigning = class {
    currentTime = 0;
    sampleRate = 48000;
    destination = {};
    resume() { calls.push('resume'); return Promise.resolve(); }
    createBuffer(_channels, count) { return { getChannelData: () => new Float32Array(count) }; }
    createBufferSource() { return { connect: () => {}, start: at => calls.push(at) }; }
    createGain() { return { gain: { value: 0 }, connect() {} }; }
  };
  game.run('globalThis.testSigningAudio=createTransferSigningAudio(audioForSigning)');
  const started = game.run('testSigningAudio.play(fakeScreen, true)');
  assert.equal(await started, true);
  assert.equal(calls.filter(value => typeof value === 'number').length, 3);
  assert.equal(await game.run('testSigningAudio.play(fakeScreen, true)'), false);
  game.run('fakeScreen.isConnected=false');
  await game.run('createTransferSigningAudio(audioForSigning).play(fakeScreen, true)');
  assert.equal(calls.filter(value => typeof value === 'number').length, 3);
});
