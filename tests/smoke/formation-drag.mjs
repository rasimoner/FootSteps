/* The formation screen of the career in a real browser: the eleven is changed by carrying, with a finger on a phone and
   with a mouse on a desktop, a starter is told how to play in the same place, and with a long bench the page moves along
   under whoever is carried.
   node --experimental-vm-modules tests/smoke/formation-drag.mjs [folder=dist] */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DESKTOP, KEREM, MENSAH, OGUZ, PHONE, YASIN, carry, finger, grass, isAtRest, middle, mouse, openGame, says } from './lineup-gestures.mjs';

const { loadGame } = createRequire(import.meta.url)('../support/game.cjs');
const SHORT_PHONE = { ...PHONE, viewport: { width: 402, height: 722 } };
const extraReserves = 10;

function career(prepare = '') {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=424242;${prepare};save()`);
  return game.storage.get('msv4');
}
const longBench = `for(let extra=0;extra<${extraReserves};extra++)S.players.push({...structuredClone(playerById(${OGUZ})),id:900+extra})`;

const game = await openGame(process.argv[2]);
const onPitch = (page, id) => page.locator(`[data-action=pickStarter][data-id="${id}"]`);
const onBench = (page, id) => page.locator(`[data-action=pickReserve][data-id="${id}"]`);

async function openScreen(device, save) {
  const page = await game.visit(device, save);
  await page.locator('.bottomnav [data-tab=plan]').click();
  await page.locator('[data-action=goMain][data-section=formation]').first().click();
  await page.locator('.formation').waitFor();
  return page;
}

async function changeByCarrying(page, pointer) {
  await carry(pointer, await middle(onBench(page, YASIN)), await middle(onPitch(page, KEREM)));
  await says(page, 'Kerem çıkar, Yasin girer');
  await pointer.release();
  await says(page, 'Yasin girdi, Kerem yedeğe geçti.');
  await isAtRest(page);
  await carry(pointer, await middle(onPitch(page, MENSAH)), await middle(onBench(page, OGUZ)));
  await pointer.release();
  await says(page, 'Oğuz girdi, Mensah yedeğe geçti.');
  assert.equal(await onPitch(page, OGUZ).count() + await onBench(page, MENSAH).count(), 2);
}

async function tellHowToPlay(page) {
  await onPitch(page, OGUZ).click();
  await page.locator('[data-action=giveOrder][data-key=holdUp]').click();
  assert.match(await onPitch(page, OGUZ).textContent(), /Topu sakla/);
  const orders = await page.locator('.starterorders').boundingBox(), him = await onPitch(page, OGUZ).boundingBox();
  assert.ok(him.y + him.height <= orders.y || him.y >= orders.y + orders.height || him.x + him.width <= orders.x, 'he stays in sight beside his orders');
}

async function ordersMakeWay(page, pointer) {
  await carry(pointer, await middle(onBench(page, KEREM)), await grass(page));
  assert.equal(await page.locator('.starterorders').isVisible(), false);
  await pointer.release();
  await isAtRest(page);
  assert.equal(await page.locator('.starterorders').isVisible(), true, 'and come back when he is let go');
}

async function everythingFits(page) {
  const [bench, bar] = [await page.locator('.bench').boundingBox(), await page.locator('.bottomnav').boundingBox()];
  assert.ok(bench.y + bench.height <= bar.y, 'the pitch and the bench fit the screen of a phone');
}

const isInSight = (page, locator) => locator.evaluate(element => {
  const { top, bottom } = element.getBoundingClientRect();
  return top >= document.querySelector('.hisarhead').getBoundingClientRect().bottom && bottom <= document.querySelector('.bottomnav').getBoundingClientRect().top;
});

async function pageMovesAlong(page, pointer) {
  const last = onBench(page, 900 + extraReserves - 1), { height } = page.viewportSize();
  assert.equal(await isInSight(page, last), false, 'the bench does not fit');
  const from = await middle(onPitch(page, MENSAH));
  await carry(pointer, from, { x: from.x + 40, y: height - 130 });
  await page.waitForFunction(() => scrollY > 0 && scrollY === (window.lastScroll ?? -1) || (window.lastScroll = scrollY, false), null, { polling: 200 });
  assert.equal(await isInSight(page, last), true, 'until its last row is in sight');
  const to = await middle(last);
  await pointer.move({ x: to.x, y: to.y + 34 });
  await pointer.release();
  await says(page, 'Oğuz girdi, Mensah yedeğe geçti.');
  assert.equal(await onPitch(page, 900 + extraReserves - 1).count(), 1);
}

try {
  for (const [device, pointerOf] of [[PHONE, finger], [SHORT_PHONE, finger], [DESKTOP, mouse]]) {
    const page = await openScreen(device, career()), pointer = await pointerOf(page);
    await everythingFits(page);
    await changeByCarrying(page, pointer);
    await tellHowToPlay(page);
    await ordersMakeWay(page, pointer);
  }
  const page = await openScreen(SHORT_PHONE, career(longBench));
  await pageMovesAlong(page, await finger(page));
  assert.deepEqual(game.errors, []);
  console.log('ok   the eleven is changed by carrying and told how to play on one screen');
} finally {
  await game.close();
}
