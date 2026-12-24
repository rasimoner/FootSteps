/* Carrying a player on the formation and on the substitution screen (modes/manager/lineup-drag.js) in a real browser:
   what the smoke tests of the two share. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

export const PHONE = { viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true };
export const DESKTOP = { viewport: { width: 1280, height: 800 } };
// Kerem plays on the right wing, Mensah up front; Yasin is a winger, Oğuz a striker
export const KEREM = 9, MENSAH = 12, OGUZ = 13, YASIN = 14;

/* The built game with a saved career, and every error its pages throw. */
export async function openGame(folder = 'dist') {
  const server = await pagesServer(folder, { port: 0 }), errors = [];
  const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const visit = async (device, save) => {
    const storageState = { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: save }] }] };
    const page = await (await browser.newContext({ ...device, storageState })).newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(server.url);
    await page.locator('.brand-opening').waitFor({ state: 'hidden' });
    return page;
  };
  return { visit, errors, close: async () => { await browser.close(); await server.close(); } };
}

export async function finger(page) {
  const session = await page.context().newCDPSession(page);
  const touch = (type, points) => session.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  return { press: at => touch('touchStart', [at]), move: at => touch('touchMove', [at]), release: () => touch('touchEnd', []) };
}
export function mouse({ mouse: pointer }) {
  return { press: async at => { await pointer.move(at.x, at.y); await pointer.down(); }, move: at => pointer.move(at.x, at.y), release: () => pointer.up() };
}

export async function middle(locator) { const box = await locator.boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; }

/* The portrait is held above the pointer, so the pointer stops a little below the place it is taken to. It is let go in
   full swing: the browser may take that for a flick and swallow the next tap, which has to count here. */
export async function carry(pointer, from, to) {
  const below = 34;
  await pointer.press(from);
  for (const part of [0.1, 0.5, 1]) await pointer.move({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y + below - from.y) * part });
}

// between the left back and the left winger nobody stands
export async function grass(page) { const pitch = await page.locator('.pitch').boundingBox(); return { x: pitch.x + 30, y: pitch.y + pitch.height * 0.51 }; }

export const status = page => page.locator('[data-drop] > [role=status]').textContent();
// a move reaches the page with its next frame
export const says = async (page, text) => page.waitForFunction(expected => document.querySelector('[data-drop] > [role=status]')?.textContent === expected, text, { timeout: 5000 })
  .catch(async () => assert.equal(await status(page), text));

export async function isAtRest(page) {
  await page.waitForFunction(() => !document.querySelector('.carried'));
  assert.equal(await page.locator('[data-lifted],[data-receives],[data-under]').count(), 0, 'nothing stays marked');
}

export async function staysInSight(page, man) {
  const orders = await page.locator('.starterorders').boundingBox(), him = await man.boundingBox();
  assert.ok(him.y + him.height <= orders.y || him.y >= orders.y + orders.height || him.x + him.width <= orders.x, 'he stays in sight beside his orders');
}

export async function ordersMakeWay(page, pointer, substitute) {
  await carry(pointer, await middle(substitute), await grass(page));
  assert.equal(await page.locator('.starterorders').isVisible(), false);
  await pointer.release();
  await isAtRest(page);
  assert.equal(await page.locator('.starterorders').isVisible(), true, 'and come back when he is let go');
}
