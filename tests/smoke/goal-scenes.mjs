/* The scenes of the preview page that show a goal: watched from the first touch until the match goes on, the one in which the player says
   with a swipe how his man celebrates, and the two in which the ball used to run away. `page` is what the page's own test knows how to do
   with it. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), { usersCarrier } = require('../support/preview-scenes.cjs');
const WATCHED = ['calm-before-the-keeper', 'goal-drive', 'goal-header', 'goal-volley', 'goal-bicycle', 'goal-free-kick', 'goal-late-winner', 'goal-conceded'];
const RUNAWAYS = ['runaway-after-a-shot-run', 'runaway-after-a-pass-run'];
const EMPTY_CORNER = { x: 40, y: 60 }, GLANCE_MILLISECONDS = 100, LONGEST_MILLISECONDS = 15000, LONGEST_WAIT_MILLISECONDS = 9000, SPRINT_MILLISECONDS = 2000, SWIPE_PIXELS = 55, MOST_STEPS = 3;
// The preview plays at 0.5x here, at which the show itself is no slower.
const LONGEST_SHOW = { 'goal-conceded': 7000, usual: 11000 };

export function scenesOfGoals(preview) {
  return async page => {
    for (const scene of WATCHED) await watchesTheGoal(preview, page, scene);
    await choosesHisCelebration(preview, page);
    for (const scene of RUNAWAYS) await keepsTheBall(preview, page, scene);
  };
}

async function watchesTheGoal(preview, page, scene) {
  const { game, cardOf, waitsForTheFirstTouch, holdClock, picture } = preview;
  await cardOf(page, scene).tap();
  await game(page).locator('.sim-scene-full[data-mode=manager]').waitFor();
  await waitsForTheFirstTouch(page, []);
  await holdClock(page);
  await touchesThePitch(preview, page);
  const toTheGoal = await goesOnUntil(preview, page, ({ goalShow }) => goalShow === 'celebration');
  assert.ok(toTheGoal <= LONGEST_WAIT_MILLISECONDS, `${scene}: the goal comes after ${toTheGoal} ms, with nothing shown in between`);
  await picture(page, `${scene}-celebration-${page.position}`);
  const toTheReplay = await goesOnUntil(preview, page, ({ goalShow }) => goalShow === 'replay'), replay = await watchesTheReplay(preview, page, scene);
  assert.ok(toTheReplay + replay <= (LONGEST_SHOW[scene] ?? LONGEST_SHOW.usual), `${scene}: the show is over in time`);
  await page.clock.resume();
  await page.locator('#back').tap();
}

async function watchesTheReplay(preview, page, scene) {
  const steps = preview.surface(page).locator('.goal-steps li');
  let most = 0;
  const milliseconds = await goesOnUntil(preview, page, async ({ goalShow }) => { most = Math.max(most, await steps.count()); return !goalShow; });
  assert.ok(most >= 1 && most <= MOST_STEPS, `${scene}: ${most} footprints`);
  return milliseconds;
}

const touchesThePitch = ({ surface }, page) => surface(page).locator('canvas.career3d-scene').tap({ position: EMPTY_CORNER });

/* The clock is moved on by hand until `holds` is true of what the pitch says of itself, with one picture for each glance: this browser
   draws slowly. Gives how long that was. */
async function goesOnUntil({ surface }, page, holds) {
  for (let milliseconds = 0; milliseconds < LONGEST_MILLISECONDS; milliseconds += GLANCE_MILLISECONDS) {
    if (await holds(await surface(page).evaluate(({ dataset }) => ({ ...dataset })))) return milliseconds;
    await page.clock.fastForward(GLANCE_MILLISECONDS);
  }
  return assert.fail(`nothing in ${LONGEST_MILLISECONDS / 1000} s: ${holds}`);
}

async function choosesHisCelebration(preview, page) {
  const { surface, openPlayerScene, holdClock, picture } = preview, pass = surface(page).locator('[data-pad=pass]');
  await openPlayerScene(page, 'choose-your-celebration');
  await holdClock(page);
  await surface(page).locator('[data-pad=shoot]').tap();
  await goesOnUntil(preview, page, ({ goalChoice }) => goalChoice === 'true');
  await picture(page, `choose-your-celebration-${page.position}`);
  await swipesDown(preview, page, 'shoot');
  await goesOnUntil(preview, page, ({ simGoalCelebration }) => simGoalCelebration === 'kneeSlide');
  await pass.tap();
  await goesOnUntil(preview, page, ({ goalShow }) => goalShow === 'replay');
  await page.clock.runFor(GLANCE_MILLISECONDS);
  await pass.tap();
  await goesOnUntil(preview, page, ({ goalShow }) => !goalShow);
  await page.clock.resume();
  await page.locator('#back').tap();
}

async function swipesDown({ centreOf }, page, button) {
  const client = await page.context().newCDPSession(page), finger = { id: 1, ...await centreOf(page, button) };
  const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  await touch('touchStart', finger);
  await touch('touchMove', { ...finger, y: finger.y + SWIPE_PIXELS });
  await touch('touchEnd');
  await client.detach();
}

// The scene presses the keys by itself: he rests, sprints, and has the ball when he is on his way.
async function keepsTheBall(preview, page, scene) {
  const { openPlayerScene, holdClock, picture, savedMatch } = preview;
  await openPlayerScene(page, scene, ['stick']);
  await holdClock(page);
  await touchesThePitch(preview, page);
  await page.clock.runFor(SPRINT_MILLISECONDS);
  await picture(page, `${scene}-${page.position}`);
  await page.clock.resume();
  assert.ok(usersCarrier(await savedMatch(page)), `${scene}: he has the ball`);
}
