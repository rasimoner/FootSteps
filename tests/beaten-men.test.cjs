const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules, loadScene } = require('./support/simulation-scene.cjs');
const { atmosphere: { dribbling, passing } } = require('../src/data/match-sim-view.json');

/* A move that works, and one man after another left behind, are told to the player at once, and his supporters like it. */
const TEAM = { id: 'user', ownershipChangedTick: 100, players: [{ id: 9 }, { id: 10 }] }, load = () => bundleModules(['beaten-men.js', 'beaten-men-call.js']);
const beat = (tick, toId, fromId = 9) => ({ type: 'beat', tick, fromId, toId });
const played = (events, { phaseSinceTick = 0, unsteady = null } = {}) => ({ events, match: { phaseSinceTick }, teams: [TEAM, { id: 'opponent', players: [{ id: 'o1', duel: { unsteady } }, { id: 'o2', duel: { unsteady: null } }] }] });

test('every man counts once, and only since the ball was won or the play began again', async () => {
  const { menBeatenInARow } = await load(), events = [beat(90, 'o1'), beat(110, 'o2'), beat(120, 'o2', 10), beat(130, 'o3'), beat(140, 9, 'o1')];
  assert.equal(menBeatenInARow(played(events), TEAM), 2);
  assert.equal(menBeatenInARow(played(events, { phaseSinceTick: 125 }), TEAM), 1);
});

test('he is told once that the other one is on the wrong foot, and how many men are behind him', async () => {
  const { createBeatenMenCall } = await load(), said = [], call = createBeatenMenCall(text => said.push(text));
  const pictures = simulation => { for (let picture = 0; picture < 3; picture++) call.draw({}, { simulation, team: TEAM }); };
  pictures(played([], { unsteady: { kind: 'lunge', sinceTick: 105 } }));
  assert.deepEqual(said, [], 'a tackle at nothing is not his doing');
  pictures(played([], { unsteady: { kind: 'wrongFooted', sinceTick: 110 } }));
  pictures(played([beat(118, 'o1')]));
  pictures(played([beat(118, 'o1'), beat(140, 'o2')]));
  assert.deepEqual(said, ['Ters ayak!', '2 adam geçildi!']);
  assert.equal(dribbling.saidFrom, 2);
});

test('his supporters get louder with every man he leaves behind', async () => {
  const { animateCareerCrowd } = await loadScene(), material = () => ({ uniforms: Object.fromEntries(['uTime', 'uExcite', 'uExciteAway', 'uGoalTime', 'uEnd', 'uHomeSurge', 'uAwaySurge'].map(key => [key, { value: 0 }])) });
  const stadium = { crowdMat: material(), flagMat: material() }, frame = { players: [], ball: { position: { x: 0, z: 0 } }, contacts: [], physicsTime: 5, phase: 'playing' };
  const after = (beaten, passes = 0) => animateCareerCrowd(stadium, frame, { userHome: true, score: [0, 0], passes, beaten }).home;
  assert.ok(after(2) > after(1) && after(1) > after(0));
  assert.ok(after(1, passing.firstPasses) > after(1), 'on top of the passes before');
  assert.ok(after(11) <= passing.mostMood);
});
