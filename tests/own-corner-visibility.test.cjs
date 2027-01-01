/* The player's own corner from the kick to the first touch: he has to see the ball and his man to time the header, in every camera that he can choose. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { bundleModules } = require('./support/simulation-scene.cjs');
const { playOwnCorner, halfRound, watch, SCREENS } = require('./support/own-corner-film.cjs');

const SEEN_SHARE = .95, SHOT_SEEN_SHARE = .9, FASTEST_TURN = 90, LAST_LOOK_SECONDS = .6, LONGEST_STEP_BACK = 5, CAMERAS = ['tv', 'stand', 'close', 'auto'];
const once = make => { let made; return () => made ??= make(); };
const loadView = once(() => Promise.all([bundleModules(['career-field-camera.js', 'scene-camera.js']), import('three')]));
const films = { 'corner-camera': once(() => playOwnCorner('corner-camera')), 'corner-header-far': once(() => playOwnCorner('corner-header-far', { tapAt: 1.6 })), 'corner-header': once(() => playOwnCorner('corner-header', { tapAt: 1.7 })) };

const servedOutward = once(() => ['corner-header-far', 'corner-camera'].map(scene => playOwnCorner(scene, { outward: 1 })));

// Every scene from the flag where it stands or, turned half round, from the other one.
const seenFrom = flag => Object.entries(films).flatMap(([scene, film]) => [[scene, film()], [`${scene} turned round`, halfRound(film())]]).filter(([, { side }]) => side === flag);
async function look(film, { screen, mode }) {
  const [modules, three] = await loadView();
  return watch(film, modules, { screen, mode, three });
}
const share = (pictures, holds) => pictures.filter(holds).length / pictures.length;
const viewsFromCornerOn = pictures => [...new Set(pictures.slice(pictures.findIndex(({ view }) => view === 'corner')).map(({ view }) => view))];
const fastest = pictures => Math.max(...pictures.map(({ turnedPerSecond }) => turnedPerSecond));

function assertBallAndManAreSeen(pictures, what) {
  const air = pictures.filter(({ isInTheAir }) => isInTheAir), last = air.filter(({ untilTouch }) => untilTouch <= LAST_LOOK_SECONDS), seen = share(air, ({ isBallSeen, isManSeen }) => isBallSeen && isManSeen);
  assert.ok(air.length > 30, `${what}: the ball is in the air`);
  assert.ok(seen >= SEEN_SHARE, `${what}: ball and man are seen together for ${(100 * seen).toFixed(0)} %`);
  assert.ok(fastest(air) <= FASTEST_TURN, `${what}: the camera turns at ${fastest(air).toFixed(0)}° a second`);
  return last;
}

for (const screen of Object.keys(SCREENS)) for (const mode of CAMERAS) test(`from the far flag, ${screen}, ${mode}: ball and man are in the picture until the first touch and under no button at the end`, async () => {
  const scenes = seenFrom(-1);
  assert.deepEqual([...new Set(scenes.map(([, { direction }]) => direction))].sort(), [-1, 1], 'attacks both ways');
  for (const [scene, film] of scenes) {
    const pictures = await look(film, { screen, mode }), last = assertBallAndManAreSeen(pictures, scene);
    assert.deepEqual(viewsFromCornerOn(pictures).slice(0, 3), ['corner', 'flight', 'return'], scene);
    // The match may hand him another man in the very last moment, and the eye needs one to go over to him.
    assert.ok(!last.some(({ isUnderButton, isNewMan }) => isUnderButton && !isNewMan), `${scene}: nothing covers them before the touch`);
  }
});

// A ball that goes to nobody of his leaves him with the taker.
for (const screen of Object.keys(SCREENS)) for (const mode of CAMERAS) test(`from the far flag, ${screen}, ${mode}: he sees the taker and the ball as long as the taker is his man`, async () => {
  for (const film of servedOutward()) {
    const pictures = await look(film, { screen, mode }), last = assertBallAndManAreSeen(pictures, `served outward, attack ${film.direction}`);
    assert.ok(!last.some(({ isUnderButton }) => isUnderButton), 'nothing covers them before the touch');
  }
});

for (const screen of Object.keys(SCREENS)) test(`from the near flag, ${screen}: the broadcast keeps ball and man in the picture as it always has`, async () => {
  for (const [scene, film] of seenFrom(1)) {
    const pictures = await look(film, { screen, mode: 'tv' });
    assertBallAndManAreSeen(pictures, scene);
    assert.deepEqual(viewsFromCornerOn(pictures), ['corner', 'return', ''], `${scene}: the camera is on his side already`);
  }
});

for (const screen of Object.keys(SCREENS)) for (const mode of CAMERAS) test(`after the touch, ${screen}, ${mode}: goal and ball are seen while his header is on its way, and the camera comes back without a jump`, async () => {
  for (const film of [films['corner-header-far'](), halfRound(films['corner-header']())]) {
    const pictures = await look(film, { screen, mode }), shot = pictures.filter(({ isAfterTouch, isHisShot }) => isAfterTouch && isHisShot), back = pictures.filter(({ view }) => view === 'return');
    assert.ok(shot.length > 5 && share(shot, ({ isGoalSeen, isBallSeen }) => isGoalSeen && isBallSeen) >= SHOT_SEEN_SHARE, 'the header at goal is seen');
    assert.ok(back.length > 10 && Math.max(...back.map(({ metresMoved }) => metresMoved)) < LONGEST_STEP_BACK, 'no cut on the way back');
  }
});
