/* Changing a player of a match by carrying him in a real browser: a finger on a phone and a mouse on a desktop, from the
   bench to the pitch and back, let go on the grass, and on a place that does not suit him.
   node --experimental-vm-modules tests/smoke/substitution-drag.mjs [folder=dist] */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DESKTOP, KEREM, MENSAH, OGUZ, PHONE, YASIN, carry, finger, grass, isAtRest, middle, mouse, openGame, says, status } from './lineup-gestures.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');

function pausedMatch() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=424242;startMatch();setMatchView("2d")');
  game.run('for(let second=0;second<30&&simulationFootballStopped(M.simulation);second++){resumeLive();advanceLive(1)}');
  game.run('pauseLive();M.activeTab="stats";save()');
  return game.storage.get('msv4');
}

const save = pausedMatch(), game = await openGame(process.argv[2]);

const onPitch = (page, id) => page.locator(`[data-action=subOut][data-id="${id}"]`);
const onBench = (page, id) => page.locator(`[data-action=doSub][data-id="${id}"]`);

async function openScreen(device) {
  const page = await game.visit(device, save);
  await page.locator('[data-action=subUI]').first().click();
  await page.locator('.substitution').waitFor();
  return page;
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
  const before = await status(page);
  await carry(pointer, await middle(onBench(page, YASIN)), await grass(page));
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
  assert.deepEqual(game.errors, []);
  console.log('ok   a player of a match is changed by carrying him, with a finger and with a mouse');
} finally {
  await game.close();
}
