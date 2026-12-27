const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules } = require('./support/simulation-scene.cjs');

/* How a keeper of a career match waits for the ball, and what he lets others see when it is dead. */
const modules = bundleModules(['scene-keeper-stance.js', 'scene-keeper-gestures.js']);
const STEP_SECONDS = 0.1, GOAL = { x: 51, y: 0, z: 0 }, STILL = { x: 0, y: 0, z: 0 };
const keeper = given => ({ id: 1, slot: 'GK', teamId: 'ours', position: GOAL, velocity: STILL, keeper: { mode: 'positioning' }, keeperPresentation: { attempts: [] }, ...given });
const theirBall = given => ({ ball: { teamId: 'theirs', ownerId: 9, position: { x: 30, y: 0.1, z: 0 }, ...given } });

test('he waits with bent knees and his hands before him while the others are near with the ball', async () => {
  const { keeperStance } = await modules;
  assert.equal(keeperStance(keeper(), theirBall()).ready, 1);
  assert.equal(keeperStance(keeper(), theirBall({ position: { x: -30, y: 0.1, z: 0 } })).ready, 0, 'not at the other end');
  assert.equal(keeperStance(keeper(), theirBall({ teamId: 'ours' })).ready, 0, 'nor with it at a team-mate\'s feet');
  assert.equal(keeperStance(keeper({ slot: 'ST' }), theirBall()).ready, 0);
});

test('he makes himself bigger the nearer a man comes, and for every boot drawn back to shoot, but not on the run', async () => {
  const { keeperStance } = await modules, spreadAt = (metres, given) => keeperStance(keeper(given), theirBall({ position: { x: GOAL.x - metres, y: 0.1, z: 0 } })).spread;
  assert.ok(spreadAt(3) > spreadAt(6) && spreadAt(6) >= spreadAt(15));
  assert.ok(spreadAt(3) > 0.8);
  assert.equal(spreadAt(20), 0);
  assert.ok(keeperStance(keeper(), theirBall({ position: { x: 31, y: 0.1, z: 0 }, strike: { action: 'shot' } })).spread > 0);
  assert.equal(spreadAt(3, { velocity: { x: 6, y: 0, z: 0 } }), 0);
});

const saved = given => ({ saved: true, technique: 'stretch', lateral: 2.5, time: 9, upAt: 11, ...given });
const deadBall = given => ({ ball: { position: { x: 52, y: 0.1, z: 33 }, restart: { kind: 'corner', teamId: 'theirs', sinceTick: 100, ...given } } });
const gesturesOf = ({ keeperGesture }, attempts, frame) => Array.from({ length: 60 }, (_, step) => keeperGesture(keeper({ keeperPresentation: { attempts } }), { ...frame, physicsTime: 10 + step * STEP_SECONDS })?.name).filter((name, index, all) => name && name !== all[index - 1]);

test('after a save he had to go far for he is up first, shakes his fist, and then puts his men in their places', async () => {
  const view = await modules;
  assert.deepEqual(gesturesOf(view, [saved()], deadBall()), ['keeperFist', 'keeperOrders']);
  assert.equal(view.keeperGesture(keeper({ keeperPresentation: { attempts: [saved()] } }), { ...deadBall(), physicsTime: 10.9 }), null, 'not while he is on the ground');
});

test('an easy save is nothing to cheer, and a ball his own team brings in needs no orders', async () => {
  const view = await modules;
  assert.deepEqual(gesturesOf(view, [saved({ lateral: 0.6 })], deadBall()), ['keeperOrders']);
  assert.deepEqual(gesturesOf(view, [], deadBall({ teamId: 'ours' })), []);
  assert.deepEqual(gesturesOf(view, [], deadBall({ kind: 'throwIn' })), []);
  assert.deepEqual(gesturesOf(view, [saved()], { ball: { position: { x: 20, y: 0.1, z: 0 } } }), [], 'nor while the ball is in play');
});
