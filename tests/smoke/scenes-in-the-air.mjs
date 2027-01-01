/* The scenes of the preview page with a ball in the air. The match is started with one touch of the pitch, or of Pas for the corner, and the button is tapped
   as the ball comes, once or twice. `page` is what the page's own test knows how to do with it. */
import assert from 'node:assert/strict';

const BETWEEN_TAPS_MILLISECONDS = 180, STRUCK_MILLISECONDS = 900;
const EMPTY_CORNER = { x: 40, y: 60 }, ATTACKING = ['stick', 'shoot', 'pass'];

const SCENES = [
  { scene: 'corner-header-far', starts: 'pass', milliseconds: 2900, kind: 'header', result: 'shot', controls: ['stick', 'pass'] },
  { scene: 'corner-header', starts: 'pass', milliseconds: 6450, kind: 'header', result: 'shot', controls: ['stick', 'pass'] },
  { scene: 'cross-and-header', milliseconds: 1350, kind: 'header', result: 'shot' },
  { scene: 'bicycle-kick', milliseconds: 1200, taps: 2, kind: 'bicycle', result: 'shot' },
  { scene: 'first-time-volley', milliseconds: 1200, kind: 'volley', result: 'shot' },
  { scene: 'clears-the-cross', button: 'run', milliseconds: 1000, kind: 'header', result: 'clearance', controls: ['stick', 'run'] },
  { scene: 'duel-in-the-air', milliseconds: 1400, kind: 'header', result: 'shot' },
];

export const playsTheBallInTheAir = preview => async page => { for (const wanted of SCENES) await strikesInTheAir(preview, page, wanted); };

async function strikesInTheAir(preview, page, { scene, starts, button = 'shoot', milliseconds, taps = 1, kind, result, controls = ATTACKING }) {
  const { openPlayerScene, picture, holdClock, savedMatch, sceneMatch } = preview, { time } = sceneMatch(scene);
  await openPlayerScene(page, scene, controls);
  await picture(page, `${scene}-${page.position}`);
  await holdClock(page);
  await startsWith(preview, page, starts);
  await page.clock.runFor(milliseconds);
  await tapsAt(page, await preview.centreOf(page, button), taps);
  await picture(page, `${scene}-tapped-${page.position}`);
  await page.clock.runFor(STRUCK_MILLISECONDS);
  await picture(page, `${scene}-struck-${page.position}`);
  await page.clock.resume();
  const { events } = await savedMatch(page), struck = events.find(event => event.time > time && event.type === 'aerialContact' && event.teamId === 'user');
  assert.deepEqual([struck?.kind, struck?.result], [kind, result], `${scene}, ${page.position}`);
}

async function startsWith({ surface, centreOf }, page, button) {
  if (!button) { await surface(page).locator('canvas.career3d-scene').tap({ position: EMPTY_CORNER }); return; }
  const { x, y } = await centreOf(page, button);
  await page.touchscreen.tap(x, y);
}

async function tapsAt(page, { x, y }, taps) {
  for (let tap = 0; tap < taps; tap++) {
    if (tap) await page.clock.runFor(BETWEEN_TAPS_MILLISECONDS);
    await page.touchscreen.tap(x, y);
  }
}
