/* A preview of an unreleased version beside the live game, in one browser at one address, as on a player's phone.
   Run before a preview is published: a career, its backups, its portraits and its offline copy are made by the real
   live build; then the preview is played through (new career, transfers, import, a 3D match, starting over, reopening)
   with every call to the browser's storage written down. Nothing of the live game may be asked for, and afterwards
   all of it must be there byte for byte.
   node --experimental-vm-modules tests/smoke/preview-isolation.mjs <live build> [preview=dist-preview]
   PREVIEW_SHOTS=<folder> keeps a picture of each screen. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { PREVIEW_BASE } from '../../tools/preview/preview-build.mjs';
import { pagesServer } from './pages-server.mjs';

const [liveBuild, previewBuild = 'dist-preview'] = process.argv.slice(2), shots = process.env.PREVIEW_SHOTS;
if (!liveBuild) throw new Error('name the folder of the live build');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const oldCareer = readFileSync(join(ROOT, 'tests/fixtures/saves/generated/mid-season.json'), 'utf8');
const savedMidMatch = execFileSync(process.execPath, ['--experimental-vm-modules', '--disable-warning=ExperimentalWarning', join(ROOT, 'tests/support/current-mid-match.cjs')],
  { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const LIVE_BACKUPS = ['v70', 'v71', 'v72', 'v73', 'v731', 'v732', 'v733'].map(release => `msv4-${release}-backup`).concat('msv4-before-import');
const OWN = 'onizleme:';

const server = await pagesServer(liveBuild, { port: 0, sites: { [PREVIEW_BASE]: previewBuild } });
const liveUrl = server.url, previewUrl = new URL(PREVIEW_BASE, liveUrl).href;
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'allow' });
context.setDefaultTimeout(30000);
if (shots) mkdirSync(shots, { recursive: true });

/* Everything this address keeps in the browser: storage, databases with their pictures, caches, workers. */
async function everythingKept() {
  const page = await context.newPage();
  await page.goto(liveUrl + 'manifest.json');
  const kept = await page.evaluate(async () => {
    const digest = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const settled = request => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const rows = async (database, store) => Promise.all((await settled(database.transaction(store).objectStore(store).getAll()))
      .map(async row => ({ ...row, picture: await digest(await new Response(row.picture).arrayBuffer()) })));
    const databases = {};
    for (const { name, version } of await indexedDB.databases()) {
      const database = await settled(indexedDB.open(name));
      databases[name] = { version, stores: await Promise.all([...database.objectStoreNames].map(async store => [store, await rows(database, store)])) };
      database.close();
    }
    const cached = {};
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      cached[name] = await Promise.all((await cache.keys()).map(async request => [request.url, await digest(await (await cache.match(request)).arrayBuffer())]));
    }
    const workers = (await navigator.serviceWorker.getRegistrations()).map(({ scope, active }) => ({ scope, script: active?.scriptURL }));
    return { storage: { ...localStorage }, databases, cached, workers };
  });
  await page.close();
  return kept;
}

const isOwn = ([name]) => name.startsWith(OWN);
const withoutPreview = ({ storage, databases, ...rest }) => ({ ...rest,
  storage: Object.fromEntries(Object.entries(storage).filter(entry => !isOwn(entry))),
  databases: Object.fromEntries(Object.entries(databases).filter(entry => !isOwn(entry))) });

async function openedPortraits(page) {
  await page.locator('.brand-opening').waitFor({ state: 'hidden' });
  await page.locator('.bottomnav [data-tab=transfer]').click();
  await page.waitForFunction(() => document.querySelector('face-picture img')?.src.startsWith('blob:'));
}

async function playLive() {
  const page = await context.newPage();
  await page.goto(liveUrl + 'manifest.json');
  await page.evaluate(({ career, backups }) => {
    localStorage.setItem('msv4', career);
    for (const name of backups) localStorage.setItem(name, `${name} of the live game`);
  }, { career: oldCareer, backups: LIVE_BACKUPS });
  await page.goto(liveUrl);
  await openedPortraits(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.close();
}

/* Writes down each use of what an address shares, with the name it was used on. Runs before the preview's own code. */
function noteStorageUse() {
  const watch = (owner, kind, methods) => {
    for (const method of methods) {
      const original = owner[method];
      owner[method] = function noted(...use) { globalThis.noteUse([`${kind}.${method}`, String(use[0] ?? '')]); return original.apply(this, use); };
    }
  };
  watch(Storage.prototype, 'storage', ['getItem', 'setItem', 'removeItem', 'clear', 'key']);
  watch(IDBFactory.prototype, 'indexedDB', ['open', 'deleteDatabase', 'databases']);
  watch(CacheStorage.prototype, 'caches', ['open', 'delete', 'has', 'keys', 'match']);
  watch(ServiceWorkerContainer.prototype, 'serviceWorker', ['register', 'getRegistration', 'getRegistrations']);
}

/* The browser's own report of what changed in the storage: it also sees a write that is no method call. */
async function noteStorageChanges(page, changes) {
  const client = await context.newCDPSession(page);
  await client.send('DOMStorage.enable');
  for (const event of ['domStorageItemAdded', 'domStorageItemUpdated', 'domStorageItemRemoved', 'domStorageItemsCleared'])
    client.on(`DOMStorage.${event}`, ({ key = 'everything' }) => changes.push(key));
}

async function openPreview() {
  const page = await context.newPage();
  page.uses = []; page.changes = []; page.errors = []; page.requested = [];
  page.on('pageerror', error => page.errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') page.errors.push(message.text()); });
  page.on('request', request => page.requested.push(request.url()));
  page.on('dialog', dialog => { page.errors.push(`dialog: ${dialog.message()}`); dialog.accept(); });
  await page.exposeFunction('noteUse', use => { page.uses.push(use); });
  await page.addInitScript(noteStorageUse);
  await noteStorageChanges(page, page.changes);
  assert.equal((await page.goto(previewUrl)).status(), 200);
  return page;
}

const screen = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });

async function saysItIsAPreview(page, name) {
  const badge = page.locator('.preview-badge');
  assert.match(await badge.innerText(), new RegExp(`^ÖNİZLEME ${version} · [0-9a-f]{7}\\+?$`));
  const seen = await badge.evaluate(strip => {
    const { left, right, top, bottom } = strip.getBoundingClientRect();
    strip.style.pointerEvents = 'auto';
    const inFront = document.elementFromPoint((left + right) / 2, (top + bottom) / 2) === strip;
    strip.style.pointerEvents = '';
    return { inFront, inside: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight, touchable: getComputedStyle(strip).pointerEvents !== 'none' };
  });
  assert.deepEqual(seen, { inFront: true, inside: true, touchable: false }, `the badge on ${name}`);
  await screen(page, name);
}

async function startsEmpty(page) {
  await page.locator('.brand-opening').waitFor({ state: 'hidden' });
  await page.locator('[data-action=newCareer]').waitFor();
  await saysItIsAPreview(page, 'start');
}

async function tours(page) {
  await page.click('[data-action=newCareer]');
  await openedPortraits(page);
  for (const tab of ['transfer', 'league', 'squad', 'plan', 'academy', 'home']) {
    await page.click(`.bottomnav [data-action="goMain"][data-tab="${tab}"]`);
    await page.waitForSelector(`.bottomnav [data-tab="${tab}"].active`);
    await saysItIsAPreview(page, tab);
  }
}

async function importsACareer(page, career) {
  await page.click('[data-action=showSettings]');
  await saysItIsAPreview(page, 'settings');
  await page.setInputFiles('input[data-action=importCareer]', { name: 'yedek.json', mimeType: 'application/json', buffer: Buffer.from(career) });
  await page.click('dialog.game-glass-dialog button[value=accept]');
}

async function playsAMatch(page) {
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  if (await page.$('[data-action=resumeLive]')) await page.click('[data-action=resumeLive]');
  const tick = Number(await page.locator('[data-sim-scene]').getAttribute('data-sim-tick'));
  await page.waitForFunction(start => Number(document.querySelector('[data-sim-scene]')?.dataset.simTick) > start + 60, tick);
  await saysItIsAPreview(page, 'match-portrait');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(1500);
  await saysItIsAPreview(page, 'match-landscape');
  await page.click('[data-pad=player]');
  await page.waitForSelector('.sim-scene-full[data-mode=player]');
  await saysItIsAPreview(page, 'match-full-screen');
  await page.click('[data-scene-full]');
  await page.setViewportSize({ width: 390, height: 844 });
}

async function reopensAnOldCareer(page) {
  await page.goto(previewUrl + 'manifest.json');
  await page.evaluate(([name, career]) => localStorage.setItem(name, career), [OWN + 'msv4', oldCareer]);
  await page.goto(previewUrl);
  await page.waitForSelector('.bottomnav');
}

async function startsOver(page) {
  await page.locator('.brand-opening').waitFor({ state: 'hidden' });
  await page.click('[data-action=showSettings]');
  await page.click('[data-action=confirmResetCareer]');
  await page.click('dialog.game-glass-dialog button[value=accept]');
  await page.waitForSelector('[data-action=newCareer]');
}

function touchedNothingLive({ uses, changes, requested, errors }) {
  const foreign = uses.filter(([call, name]) => !/^(?:storage|indexedDB)\./.test(call) || !name.startsWith(OWN));
  assert.deepEqual(foreign, [], 'the preview used something that is not its own');
  assert.deepEqual(changes.filter(name => !name.startsWith(OWN)), []);
  assert.ok(uses.length > 10 && changes.length > 2, 'the use was written down');
  assert.deepEqual(requested.filter(url => url.startsWith(liveUrl)), [], 'and asked for no file of the live game');
  assert.deepEqual(errors, []);
}

const largest = storage => Object.entries(storage).filter(isOwn).map(([name, value]) => `${name} ${Math.round(value.length / 1024)}K`).join(', ');

async function liveCareerStillOpens() {
  const page = await context.newPage();
  await page.goto(liveUrl);
  await page.waitForSelector('.bottomnav');
  assert.equal(await page.locator('.preview-badge').count(), 0);
  assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), true, 'with its offline copy');
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('.bottomnav');
  await context.setOffline(false);
  await page.close();
}

try {
  await playLive();
  const before = await everythingKept();
  assert.deepEqual(Object.keys(before.storage).sort(), ['msv4', ...LIVE_BACKUPS].sort());
  assert.ok(before.databases['footsteps-portraits'].stores[0][1].length > 0 && Object.keys(before.cached).length === 1 && before.workers.length === 1);
  const page = await openPreview();
  await startsEmpty(page);
  await tours(page);
  await importsACareer(page, savedMidMatch);
  await playsAMatch(page);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('[data-scene-loading]')?.hidden);
  const played = await everythingKept();
  assert.deepEqual(withoutPreview(played), before, 'during the match everything of the live game is as it was');
  await reopensAnOldCareer(page);
  await startsOver(page);
  await page.close();
  touchedNothingLive(page);
  const after = await everythingKept();
  assert.deepEqual(withoutPreview(after), before, 'everything of the live game is as it was');
  assert.deepEqual(Object.keys(after.databases).sort(), ['footsteps-portraits', OWN + 'footsteps-portraits']);
  await liveCareerStillOpens();
  console.log(`ok   preview isolation: ${page.uses.length} uses and ${page.changes.length} changes of the storage, all under "${OWN}"; the live career, ${LIVE_BACKUPS.length} backups, ` +
    `${before.databases['footsteps-portraits'].stores[0][1].length} portrait(s), ${Object.values(before.cached)[0].length} cached files and its worker unchanged`);
  console.log(`     the preview kept: ${largest(played.storage)}`);
} finally {
  await browser.close();
  await server.close();
}
