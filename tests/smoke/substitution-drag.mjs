/* The substitution screen of a match in a real browser, with a finger on a phone and with a mouse on a desktop: players
   are changed by carrying them, a change that waits is taken back, a man is told how to play in the same place, and
   whoever does not suit a place is asked about first.
   node --experimental-vm-modules tests/smoke/substitution-drag.mjs [folder=dist] */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DESKTOP, KEREM, MENSAH, OGUZ, PHONE, YASIN, carry, finger, grass, isAtRest, middle, mouse, openGame, ordersMakeWay, says, status, staysInSight } from './lineup-gestures.mjs';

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

async function substituteOntoPitch(page, pointer) {
  await carry(pointer, await middle(onBench(page, YASIN)), await middle(onPitch(page, KEREM)));
  assert.equal(await page.locator('.carried').count(), 1, 'his portrait follows the pointer');
  await says(page, 'Kerem çıkar, Yasin girer');
  if (process.env.SUBSTITUTION_SHOT) await page.screenshot({ path: `${process.env.SUBSTITUTION_SHOT}-${page.viewportSize().width}.png` });
  await pointer.release();
  await says(page, 'İlk duruşta Yasin girecek, Kerem çıkacak.');
  assert.match(await onPitch(page, KEREM).textContent(), /⇄ Yasin/);
  assert.match(await onBench(page, YASIN).textContent(), /Girecek/);
  await isAtRest(page);
}

async function takeItBack(page) {
  await onPitch(page, KEREM).click();
  await page.locator('[data-action=takeBackChange]').click();
  await says(page, 'Kerem sahada kalıyor, değişiklik geri alındı.');
  assert.doesNotMatch(await onPitch(page, KEREM).textContent(), /⇄/);
}

async function playerOntoBench(page, pointer) {
  await carry(pointer, await middle(onPitch(page, MENSAH)), await middle(onBench(page, OGUZ)));
  await says(page, 'Mensah çıkar, Oğuz girer');
  await pointer.release();
  await says(page, 'İlk duruşta Oğuz girecek, Mensah çıkacak.');
}

async function tellHowToPlay(page) {
  await onPitch(page, KEREM).click();
  await page.locator('[data-action=giveMatchOrder][data-key=inside]').click();
  assert.match(await onPitch(page, KEREM).textContent(), /İçe kat et/);
  await staysInSight(page, onPitch(page, KEREM));
}

async function backToTheMatch(page) {
  await page.locator('[data-action=closeMatchOverlay]').click();
  await page.locator('.substitution').waitFor({ state: 'detached' });
  assert.match(await page.locator('[data-live-commentary]').textContent(), /Mensah için değişiklik bir sonraki duruşta/);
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
  await says(page, 'İlk duruşta Oğuz girecek, Kerem çıkacak. ⚠ Mevki dışı');
}

try {
  for (const [device, pointerOf] of [[PHONE, finger], [DESKTOP, mouse]]) {
    const page = await openScreen(device), pointer = await pointerOf(page);
    await letGoOnTheGrass(page, pointer);
    await substituteOntoPitch(page, pointer);
    await takeItBack(page);
    await tellHowToPlay(page);
    await ordersMakeWay(page, pointer, onBench(page, YASIN));
    await playerOntoBench(page, pointer);
    await backToTheMatch(page);
  }
  const page = await openScreen(PHONE);
  await wrongPlaceAsksFirst(page, await finger(page));
  await theNextTapCounts(page);
  assert.deepEqual(game.errors, []);
  console.log('ok   the side is changed by carrying and told how to play on the substitution screen');
} finally {
  await game.close();
}
