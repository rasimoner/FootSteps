import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const server = await pagesServer('dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const click = async selector => page.locator(selector).first().tap();
const measure = selector => page.locator(selector).first().boundingBox();
const check = async name => {
  await page.waitForTimeout(100);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ': overflow');
  const heading = page.locator('#app h1').first();
  if (await heading.count()) assert.ok((await heading.boundingBox()).height <= 56, name + ': compact title');
  await page.screenshot({ path: '/tmp/fs-density-' + name + '.png' });
};
const pair = async (left, right) => {
  const a = await measure(left), b = await measure(right);
  assert.ok(a.x + a.width <= b.x + 1 && Math.abs(a.y-b.y) < 2, left + ' and ' + right + ' share the row');
};
const checkCompactButtons = async selector => {
  const controls = await page.locator(selector).evaluateAll(buttons => buttons.map(button => ({
    height: button.getBoundingClientRect().height,
    font: getComputedStyle(button).fontSize
  })));
  assert.ok(controls.length > 0 && controls.every(control => control.height === 36 && control.font === '13px'),
    'Repeated player cards use the shared compact button size');
};
const checkSizeVariants = async () => {
  const result = await page.evaluate(() => {
    const card = document.querySelector('#app .card');
    const sample = document.createElement('div');
    sample.innerHTML = ['sm', 'md', 'lg', 'xl'].map(size => '<button data-size="' + size + '">Test</button>').join('');
    card.append(sample);
    const measurements = Array.from(sample.children, button => [button.getBoundingClientRect().height, getComputedStyle(button).fontSize]);
    sample.remove();
    return measurements;
  });
  assert.deepEqual(result, [[36, '13px'], [44, '14px'], [48, '15px'], [56, '16px']], 'New buttons can select each common size');
};
const tab = async name => click('.bottomnav [data-tab=' + name + ']');
try {
  await page.goto(server.url);
  await page.getByRole('button', { name: 'Yeni Kariyer' }).tap();
  await page.locator('.brand-opening').waitFor({ state: 'hidden' });
  await page.locator('.decisiontray').waitFor();
  await click('.traychoices button');
  await check('home');
  await tab('league');
  await pair('#app > .card:has(.leaguehead)', '#app > .card:has(.leaguehead) + .card');
  await check('league');
  await tab('squad');
  await pair('#app > .player:nth-last-child(n+2)', '#app > .player:nth-last-child(n+2) + .player');
  await check('squad');
  await click('[data-action=showHighlights]');
  await check('highlights');
  await click('.navback');
  await click('[data-action=showPlayerProfile]');
  await pair('#app > .attrs', '#app > .attrs + .attrs');
  await check('profile');
  await tab('plan');
  await check('plan');
  await click('[data-section=formation]');
  assert.ok((await measure('.pitch')).height <= 250);
  assert.ok((await measure('.pitch')).x + (await measure('.pitch')).width <= (await measure('.career-formation-aside')).x);
  await check('formation');
  await click('.pitch .pc');
  await check('lineup');
  await click('[data-action=fieldAction]');
  await check('instruction');
  await click('.navback');
  await click('.pitch .pc');
  await click('[data-action=replacementList]');
  await check('replacement');
  await click('.navback');
  await click('.navback');
  await tab('transfer');
  assert.ok((await measure('.vscene')).height <= 104, 'Compact transfer banner');
  await pair('#app > .vplayer', '#app > .vplayer + .vplayer');
  await checkCompactButtons('.vplayer .vbtns button');
  await check('transfer');
  await click('[data-action=showMarketProfile]');
  await check('market-profile');
  if (await page.locator('[data-action=v6Talk]:not(:disabled)').count()) {
    await click('[data-action=v6Talk]');
    await check('negotiation');
  }
  await tab('academy');
  assert.ok((await measure('.vscene')).height <= 104, 'Compact academy banner');
  await checkCompactButtons('.card:has(> button[data-action=showAcademyProfile]) > button');
  await checkSizeVariants();
  await check('academy');
  await click('[data-action=showAcademyProfile]');
  await check('academy-profile');
  await click('[data-action=academyMeeting]');
  await check('academy-meeting');
  await click('[data-action=promoteV6]');
  await click('[data-action=runCinematicNext]');
  await click('.headtools [data-action=showSettings]');
  await pair('[data-experimental-setting]', '[data-experimental-setting] + .card');
  await check('settings');
  await click('.headtools [data-action=showInbox]');
  assert.ok(await page.locator('.inboxmsg').count() >= 2);
  await pair('#app > .inboxmsg', '#app > .inboxmsg + .inboxmsg');
  await check('inbox');
  await tab('home');
  await click('[data-action=showWorld]');
  await check('world');
  await page.setViewportSize({ width: 568, height: 320 });
  for (const section of ['league','squad','plan','transfer','academy']) {
    await tab(section);
    await check('small-' + section);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await tab('home');
  await click('.headtools [data-action=showInbox]');
  await page.locator('#app').evaluate(app => {
    for (const [side, value] of [['left','60px'],['right','60px'],['bottom','21px']]) app.style.setProperty('--career-safe-' + side, value);
  });
  const last = page.locator('.inboxmsg').last();
  await last.locator('button').last().scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const button = await last.locator('button').last().boundingBox();
  const dock = await measure('.bottomnav');
  assert.ok(button.y + button.height <= dock.y + 1, 'Last inbox action is not behind the dock');
  await check('inbox-insets');
  await tab('home');
  await page.locator('#app').evaluate(app => {
    for (const side of ['left','right','bottom']) app.style.removeProperty('--career-safe-' + side);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const section of ['home','league','squad','plan','transfer','academy']) {
    await tab(section);
    if (section === 'academy') await checkCompactButtons('.card:has(> button[data-action=showAcademyProfile]) > button');
    if (section === 'transfer') await checkCompactButtons('.vplayer .vbtns button');
    await check('portrait-' + section);
  }
  assert.deepEqual(errors, []);
  console.log('ok: compact career screen and detail navigation');
} finally {
  await browser.close();
  await server.close();
}
