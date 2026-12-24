/* Changing a player by carrying him (modes/manager/substitution-drag.js) in a real browser: a finger on a phone and a
   mouse on a desktop, from the bench to the pitch and back, let go on the grass, and on a place that does not suit him.
   node --experimental-vm-modules tests/smoke/substitution-drag.mjs [folder=dist] */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const PHONE = { viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1280, height: 800 } };
// Kerem plays on the right wing, Mensah up front; Yasin is a winger, Oğuz a striker
const KEREM = 9, MENSAH = 12, OGUZ = 13, YASIN = 14;

function pausedMatch() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=424242;startMatch();setMatchView("2d")');
  game.run('for(let second=0;second<30&&simulationFootballStopped(M.simulation);second++){resumeLive();advanceLive(1)}');
  game.run('pauseLive();M.activeTab="stats";save()');
  return game.storage.get('msv4');
}

const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const save = pausedMatch(), errors = [];

const onPitch = (page, id) => page.locator(`[data-action=subOut][data-id="${id}"]`);
const onBench = (page, id) => page.locator(`[data-action=doSub][data-id="${id}"]`);
const status = page => page.locator('.substitution > [role=status]').textContent();
// a move reaches the page with its next frame
const says = async (page, text) => page.waitForFunction(expected => document.querySelector('.substitution > [role=status]')?.textContent === expected, text, { timeout: 5000 })
  .catch(async () => assert.equal(await status(page), text));
async function middle(locator) { const box = await locator.boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; }

async function openScreen(device) {
  const storageState = { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: save }] }] };
  const page = await (await browser.newContext({ ...device, storageState })).newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.url);
  await page.locator('.brand-opening').waitFor({ state: 'hidden' });
  await page.locator('[data-action=subUI]').first().click();
  await page.locator('.substitution').waitFor();
  return page;
}

async function finger(page) {
  const session = await page.context().newCDPSession(page);
  const touch = (type, points) => session.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  return { press: at => touch('touchStart', [at]), move: at => touch('touchMove', [at]), release: () => touch('touchEnd', []) };
}
function mouse({ mouse: pointer }) {
  return { press: async at => { await pointer.move(at.x, at.y); await pointer.down(); }, move: at => pointer.move(at.x, at.y), release: () => pointer.up() };
}

/* The portrait is held above the pointer, so the pointer stops a little below the place it is taken to. It is let go in
   full swing: the browser may take that for a flick and swallow the next tap, which has to count here. */
async function carry(pointer, from, to) {
  const below = 34;
  await pointer.press(from);
  for (const part of [0.1, 0.5, 1]) await pointer.move({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y + below - from.y) * part });
}

async function isAtRest(page) {
  await page.waitForFunction(() => !document.querySelector('.carried'));
  assert.equal(await page.locator('[data-lifted],[data-receives],[data-under]').count(), 0, 'nothing stays marked');
}

const requested = page => page.evaluate(() => document.querySelector('#app').textContent.includes('değişiklik bir sonraki duruşta'));

async function substituteOntoPitch(page, pointer) {
  await carry(pointer, await middle(onBench(page, YASIN)), await middle(onPitch(page, KEREM)));
  assert.equal(await page.locator('.carried').count(), 1, 'his portrait follows the pointer');
  await says(page, 'Kerem çıkar, Yasin girer');
  if (process.env.SUBSTITUTION_SHOT) await page.screenshot({ path: `${process.env.SUBSTITUTION_SHOT}-${page.viewportSize().width}.png` });
  await pointer.release();
  await page.locator('.substitution').waitFor({ state: 'detached' });
  await page.locator('[data-action=subUI]').first().click();
  assert.match(await onPitch(page, KEREM).textContent(), /⇄ Yasin/);
  assert.match(await onBench(page, YASIN).textContent(), /Girecek/);
  await isAtRest(page);
}

async function playerOntoBench(page, pointer) {
  await carry(pointer, await middle(onPitch(page, MENSAH)), await middle(onBench(page, OGUZ)));
  await says(page, 'Mensah çıkar, Oğuz girer');
  await pointer.release();
  await page.locator('.substitution').waitFor({ state: 'detached' });
}

async function letGoOnTheGrass(page, pointer) {
  const before = await status(page), pitch = await page.locator('.substitution .pitch').boundingBox();
  await carry(pointer, await middle(onBench(page, YASIN)), { x: pitch.x + 30, y: pitch.y + pitch.height * 0.44 });
  await pointer.release();
  await isAtRest(page);
  await says(page, before);
  assert.equal(await page.locator('[aria-pressed=true]').count(), 0, 'and nobody is picked');
}

async function wrongPlaceAsksFirst(page, pointer) {
  await carry(pointer, await middle(onBench(page, OGUZ)), await middle(onPitch(page, KEREM)));
  await says(page, 'Kerem çıkar, Oğuz girer • ⚠ Mevki dışı');
  await pointer.release();
  await page.locator('.game-glass-dialog[open]').getByText('Vazgeç').click();
  assert.equal(await onPitch(page, KEREM).getAttribute('aria-pressed'), 'true', 'he stays picked to go off');
  assert.equal(await page.locator('.carried').count(), 0);
}

async function theNextTapCounts(page) {
  await onBench(page, OGUZ).tap();
  await page.locator('.game-glass-dialog[open]').getByText('Yine de oynat').click();
  await page.locator('.substitution').waitFor({ state: 'detached' });
  assert.ok(await requested(page));
}

try {
  for (const [device, pointerOf] of [[PHONE, finger], [DESKTOP, mouse]]) {
    const page = await openScreen(device), pointer = await pointerOf(page);
    await letGoOnTheGrass(page, pointer);
    await substituteOntoPitch(page, pointer);
    await playerOntoBench(page, pointer);
  }
  const page = await openScreen(PHONE);
  await wrongPlaceAsksFirst(page, await finger(page));
  await theNextTapCounts(page);
  assert.deepEqual(errors, []);
  console.log('ok   a player is changed by carrying him, with a finger and with a mouse');
} finally {
  await browser.close();
  await server.close();
}
