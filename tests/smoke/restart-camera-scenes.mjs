/* The scenes of the preview page with the camera behind the player's own corner and penalty: no button stands before the ball or the goal, and from the kick on
   the view goes back to the chosen camera without a cut. At a corner it stays on his side until somebody has touched the ball, and the name over his man is in
   the picture and under no button all that time. `preview` is what the page's own test knows how to do with it. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { PerspectiveCamera, Vector3 } from 'three';

const require = createRequire(import.meta.url), { bundleModules } = require('../support/simulation-scene.cjs'), { pitch } = require('../../src/data/match-sim.json');
const GLANCE_MILLISECONDS = 50, LONGEST_GLANCES = 120, TAP_MILLISECONDS = 100, GOAL = { half: 3.66, height: 2.44 };
const SCENES = [{ scene: 'corner-camera', view: 'corner', button: 'pass', onItsWay: ['flight', 'return'] }, { scene: 'corner-header', view: 'corner', button: 'pass', onItsWay: ['flight', 'return'] }, { scene: 'penalty-camera', view: 'penalty', button: 'shoot' }];
const BUTTONS = ['stick', 'through', 'shoot', 'pass', 'run'].map(name => `[data-pad="${name}"]`), FLIGHT_GLANCES = 20, NAMED_SHARE = .95;

export const showsHisRestarts = preview => async page => { for (const wanted of SCENES) await showsHisRestart(preview, page, wanted); };

async function showsHisRestart(preview, page, { scene, view, button, onItsWay = ['return'] }) {
  const { openPlayerScene, picture, holdClock, surface } = preview, viewNow = () => surface(page).getAttribute('data-sim-restart-view');
  await openPlayerScene(page, scene, ['stick', button]);
  await holdClock(page);
  await tap(preview, page, 'stick');
  await glanceUntil(page, async () => await viewNow() === view && await surface(page).getAttribute('data-waiting') === view, `${scene}: the camera goes behind the ball`);
  await picture(page, `${scene}-${page.position}`);
  await nothingCoversBallAndGoal(preview, page, { scene, view });
  await tap(preview, page, button);
  const views = [view], named = [];
  await glanceUntil(page, async () => { const now = await viewNow(); if (now === 'flight') named.push(await seesHisName(preview, page)); if (now !== views.at(-1)) { views.push(now); await picture(page, `${scene}-${now || 'chosen'}-${page.position}`); } return now === ''; }, `${scene}: the chosen camera is back`);
  assert.deepEqual(views, [view, ...onItsWay, ''], `${scene}, ${page.position}`);
  if (onItsWay.includes('flight')) assert.ok(named.length > FLIGHT_GLANCES && named.filter(Boolean).length / named.length >= NAMED_SHARE, `${scene}: his man is seen in ${named.filter(Boolean).length} of ${named.length} pictures, ${page.position}`);
  await page.clock.resume();
  await page.locator('#back').tap();
}

async function seesHisName({ surface }, page) {
  const boxOf = control => surface(page).locator(control).boundingBox(), [field, name, ...buttons] = await Promise.all(['canvas.career3d-scene', '[data-pad="marker"]', ...BUTTONS].map(boxOf));
  if (!field || !name) return false;
  const x = name.x + name.width / 2, y = name.y + name.height, isIn = box => !!box && x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
  return isIn(field) && !buttons.some(isIn);
}

async function glanceUntil(page, holds, what) {
  for (let glance = 0; glance < LONGEST_GLANCES; glance++) { if (await holds()) return; await page.clock.runFor(GLANCE_MILLISECONDS); }
  assert.fail(`${what}, ${page.position}`);
}

async function tap({ centreOf }, page, control) {
  const client = await page.context().newCDPSession(page), finger = { id: 1, ...await centreOf(page, control) };
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
  await page.clock.runFor(TAP_MILLISECONDS);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await client.detach();
}

async function nothingCoversBallAndGoal({ surface, sceneMatch }, page, { scene, view }) {
  const field = await surface(page).locator('canvas.career3d-scene').boundingBox(), points = await pointsToSee(sceneMatch(scene), { view, field });
  const buttons = await surface(page).locator(':is(.sim-pad [data-pad], .sim-scene-tools, .sim-scene-controls) >> visible=true').evaluateAll(all => all.filter(({ tagName, dataset }) => tagName === 'BUTTON' || dataset.pad === 'stick').map(button => button.dataset.pad));
  for (const control of [...buttons.map(name => `[data-pad="${name}"]`), '[data-scene-pause]', '[data-pad="hint"]']) {
    const box = await surface(page).locator(control).boundingBox();
    for (const [name, { x, y }] of Object.entries(points)) assert.ok(x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height, `${control} stands before ${name} in ${scene}, ${page.position}`);
  }
}

async function pointsToSee({ teams, ball: { restart } }, { view, field }) {
  const cameras = await bundleModules(['corner-camera.js', 'scene-camera.js']), { direction } = teams.find(({ id }) => id === 'user'), { x, y } = restart.position, aspect = field.width / field.height;
  const frame = { ball: { position: { x, y: 0, z: y }, restart }, players: [{ id: restart.takerId, direction }] }, options = { teamId: 'user', aspect, waiting: true };
  const shot = view === 'corner' ? cameras.manualCornerCameraShot(frame, options) : cameras.manualPenaltyCameraShot(frame, options), camera = new PerspectiveCamera(shot.fov, aspect, .1, 400), line = pitch.length / 2 * direction;
  camera.position.copy(shot.position);
  camera.lookAt(shot.look.x, shot.look.y, shot.look.z);
  camera.updateMatrixWorld();
  const places = { 'the ball': [x, .11, y], 'the near post': [line, GOAL.height, GOAL.half], 'the far post': [line, GOAL.height, -GOAL.half], 'the goal mouth': [line, 0, 0] };
  return Object.fromEntries(Object.entries(places).map(([name, place]) => { const seen = new Vector3(...place).project(camera); return [name, { x: field.x + (1 + seen.x) / 2 * field.width, y: field.y + (1 - seen.y) / 2 * field.height }]; }));
}
