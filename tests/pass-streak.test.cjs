const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules, loadScene } = require('./support/simulation-scene.cjs');
const { atmosphere: { passing } } = require('../src/data/match-sim-view.json');

/* The longer the user's team sends the ball from man to man, the louder his supporters get, and he is told so. */
const TEAM = { id: 'user', ownershipChangedTick: 100 }, loadStreak = () => bundleModules(['pass-streak.js', 'pass-streak-call.js']);
const pass = (tick, change = {}) => ({ type: 'pass', tick, teamId: 'user', success: true, actualToId: 'a', ...change });
const played = (events, phaseSinceTick = 0) => ({ events, match: { phaseSinceTick } });

test('only passes that have come to a team-mate since the ball was won count', async () => {
  const { passesInARow } = await loadStreak(), between = { type: 'firstTouch', tick: 120, teamId: 'user' };
  assert.equal(passesInARow(played([pass(90), pass(110), between, pass(130), pass(140, { success: null, actualToId: null })]), TEAM), 2);
  assert.equal(passesInARow(played([pass(110), pass(130)], 120), TEAM), 1, 'and since the play began again');
  assert.equal(passesInARow(played([pass(110), pass(120, { restartKind: 'throwIn' }), pass(130)]), TEAM), 1, 'a throw-in is no pass');
});

test('he is told once at each round number, and again in a new move', async () => {
  const { createPassStreakCall } = await loadStreak(), said = [], call = createPassStreakCall(text => said.push(text)), events = [];
  const go = (count, team = TEAM) => { for (let index = 0; index < count; index++) { events.push(pass(team.ownershipChangedTick + index)); for (let picture = 0; picture < 3; picture++) call.draw({}, { simulation: played(events), team }); } };
  go(passing.saidAt[1]);
  assert.deepEqual(said, passing.saidAt.slice(0, 2).map(count => `${count} pas üst üste`));
  go(passing.saidAt[0], { ...TEAM, ownershipChangedTick: 500 });
  assert.equal(said.length, 3);
});

for (const userHome of [true, false]) test(`his supporters get louder, ${userHome ? 'at home' : 'away'}`, async () => {
  const { animateCareerCrowd } = await loadScene(), material = () => ({ uniforms: Object.fromEntries(['uTime', 'uExcite', 'uExciteAway', 'uGoalTime', 'uEnd', 'uHomeSurge', 'uAwaySurge'].map(key => [key, { value: 0 }])) });
  const stadium = { crowdMat: material(), flagMat: material() }, frame = { players: [], ball: { position: { x: 0, z: 0 } }, contacts: [], physicsTime: 5, phase: 'playing' };
  const own = userHome ? 'home' : 'away', other = userHome ? 'away' : 'home', after = passes => animateCareerCrowd(stadium, frame, { userHome, score: [0, 0], passes });
  assert.ok(after(8)[own] > after(passing.firstPasses)[own] && after(passing.firstPasses)[own] > after(0)[own]);
  assert.ok(after(60)[own] <= passing.mostMood);
  assert.equal(after(8)[other], after(0)[other]);
});
