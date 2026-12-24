/* The player editor (modes/manager/player-editor) in a real browser on a phone and a desktop: a slider answers while it
   is dragged, the man himself grows with it, what is set is what his profile says after the game is opened again, and
   a new man joins a league club.
   node --experimental-vm-modules tests/smoke/player-editor.mjs [folder=dist] */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const DEVICES = [
  { viewport: { width: 402, height: 874 }, isMobile: true, hasTouch: true },
  { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true },
  { viewport: { width: 874, height: 402 }, isMobile: true, hasTouch: true },
  { viewport: { width: 1280, height: 800 } },
];
const MENSAH = 12, CLUB = 'Kadıköy Rüzgârı';

function career() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();S.matchSalt=424242;init();save()');
  return game.storage.get('msv4');
}

const server = await pagesServer(process.argv[2] || 'dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const save = career(), errors = [];

async function openGame(device) {
  const storageState = { cookies: [], origins: [{ origin: new URL(server.url).origin, localStorage: [{ name: 'msv4', value: save }] }] };
  const page = await (await browser.newContext({ ...device, storageState, serviceWorkers: 'block' })).newPage();
  page.on('pageerror', error => errors.push(error.message));
  await start(page);
  return page;
}

async function start(page) {
  await page.goto(server.url);
  await page.locator('.brand-opening').waitFor({ state: 'hidden' });
}

const headline = page => page.locator('.editorabout').innerText();

async function fitsTheScreen(page, where) {
  const { width } = page.viewportSize();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= width, `${where} is no wider than ${width}`);
  const outside = await page.locator('.playereditor .card').evaluateAll(cards => cards.flatMap(card => [...card.querySelectorAll('*')]
    .filter(part => part.getBoundingClientRect().right > card.getBoundingClientRect().right + 1).map(part => part.className || part.tagName)));
  assert.deepEqual(outside.filter(name => !/portrait/.test(name) && !['I', 'IMG', 'FACE-PICTURE'].includes(name)), [], `${where} at ${width}`);
}

async function dragSlider(page, field, to) {
  const slider = page.locator(`input[type=range][data-field=${field}]`);
  await slider.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await slider.boundingBox(), middle = y + height / 2;
  await page.mouse.move(x + width / 2, middle);
  await page.mouse.down();
  for (const part of [.6, .7, to]) await page.mouse.move(x + width * part, middle);
  const shown = await page.locator(`input[type=number][data-field=${field}]`).inputValue();
  assert.equal(await slider.inputValue(), shown, 'the box follows the finger');
  await page.mouse.up();
  return Number(shown);
}

// How far below the top of his picture the man's head is, as a part of the picture. The canvas can only be read in the
// frame it was drawn in, after it was drawn, so it is looked at until there is something on it.
const headAt = page => page.locator('.figurecanvas').evaluate(canvas => new Promise(resolve => {
  const copy = Object.assign(document.createElement('canvas'), { width: 80, height: 200 }), paint = copy.getContext('2d', { willReadFrequently: true });
  const read = () => {
    paint.clearRect(0, 0, copy.width, copy.height);
    paint.drawImage(canvas, 0, 0, copy.width, copy.height);
    const pixel = paint.getImageData(0, 0, copy.width, copy.height).data.findIndex((value, index) => index % 4 === 3 && value > 128);
    if (pixel < 0) setTimeout(() => requestAnimationFrame(read)); else resolve(Math.floor(pixel / 4 / copy.width) / copy.height);
  };
  read();
}));

// the camera and the man come to rest within a second
const settled = page => page.waitForTimeout(1200);

async function growsBeforeOurEyes(page) {
  await page.locator('.editorfigure[data-live]').waitFor();
  await settled(page);
  const before = await headAt(page), height = await dragSlider(page, 'height', .9);
  await settled(page);
  assert.ok(await headAt(page) < before - .03, 'he is taller on the screen too');
  return height;
}

// the portrait of whoever is meant has been taken: it was not among the game's pictures
const photographed = (page, where) => page.waitForFunction(selector => document.querySelector(`${selector} face-picture img`)?.src.startsWith('blob:'), where);

async function getsAnotherFace(page) {
  await page.locator('[data-tab=face][role=tab]').click();
  assert.equal(await page.locator('.figureviews [aria-pressed=true]').getAttribute('data-view'), 'face', 'his face is looked at while it is chosen');
  const last = '.editorfaces button:last-child';
  await photographed(page, last);
  await page.locator(last).click();
  assert.equal(await page.locator(last).getAttribute('aria-pressed'), 'true');
  await page.locator('[data-field=hair][data-value=mohawk]').click();
  await page.locator('[data-field=eyes][data-value=blue]').click();
  await fitsTheScreen(page, 'his face');
}

async function editMensah(page) {
  await page.locator('[data-action=showSettings]').click();
  await page.locator('.settings-players [data-action=openPlayerList]').click();
  await page.locator(`[data-action=editPlayer][data-id="${MENSAH}"]`).click();
  await page.locator('[data-field=name]').fill('Kwame Mensah');
  assert.match(await headline(page), /Kwame Mensah/, 'the name is read while it is typed');
  for (const tab of ['who', 'face', 'body', 'skills']) { await page.locator(`[data-tab=${tab}][role=tab]`).click(); await fitsTheScreen(page, tab); }
  const overall = await dragSlider(page, 'overall', .8);
  await page.locator('[data-tab=body][role=tab]').click();
  const height = await growsBeforeOurEyes(page);
  await getsAnotherFace(page);
  assert.match(await headline(page), new RegExp(`${(height / 100).toFixed(2).replace('.', ',')} m[^]*OVR\\s+${overall}`));
  if (process.env.EDITOR_SHOT) await page.screenshot({ path: `${process.env.EDITOR_SHOT}-${page.viewportSize().width}.png` });
  const canvas = await page.locator('.figurecanvas').elementHandle();
  await page.locator('[data-action=saveEditedPlayer]').click();
  await page.getByRole('status').filter({ hasText: 'Kwame Mensah kaydedildi' }).waitFor();
  await page.waitForFunction(left => left.getContext('webgl2').isContextLost(), canvas);
  return { overall, height };
}

async function isStillSo(page, { overall, height }) {
  await start(page);
  await page.locator('.bottomnav [data-tab=squad]').click();
  await page.locator(`[data-action=showPlayerProfile][data-id="${MENSAH}"]`).click();
  const profile = await page.locator('.profilehero').innerText();
  assert.match(profile, new RegExp(`Kwame Mensah[^]*OVR ${overall}[^]*${(height / 100).toFixed(2).replace('.', ',')} m`));
  await photographed(page, '.profilehero');
}

async function makeSomeoneNew(page) {
  await page.locator('[data-action=showSettings]').click();
  await page.locator('.settings-players [data-action=newPlayer]').click();
  await page.locator('select[data-field=place]').selectOption(CLUB);
  await page.locator('[data-field=name]').fill('Dev Forvet');
  await fitsTheScreen(page, 'a new player');
  await page.locator('[data-action=saveEditedPlayer]').click();
  await page.getByRole('status').filter({ hasText: `Dev Forvet artık ${CLUB} kadrosunda` }).waitFor();
  assert.equal(await page.locator('.editorrow').filter({ hasText: 'Dev Forvet' }).count(), 1);
  await page.locator('[data-action=editorQuery]').fill('mensah');
  assert.ok(await page.locator('.editorrow').filter({ hasText: 'Kwame Mensah' }).isVisible(), 'the search answers while it is typed');
}

try {
  for (const device of DEVICES) {
    const page = await openGame(device);
    await isStillSo(page, await editMensah(page));
    await makeSomeoneNew(page);
    await page.context().close();
  }
  assert.deepEqual(errors, []);
  console.log('Player editor: edited, saved, reopened and created on', DEVICES.map(({ viewport }) => viewport.width).join(', '));
} finally {
  await browser.close();
  await server.close();
}
