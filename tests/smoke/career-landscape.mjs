import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';

const server = await pagesServer('dist', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const rect = selector => page.locator(selector).boundingBox();
const save = () => page.evaluate(() => localStorage.getItem('msv4'));
const checkHeader = async landscape => {
  const header = page.locator('#app > .hisarhead');
  assert.equal(await header.locator('.weekstrip').count(), 1, 'Calendar shares the header surface');
  assert.equal(await page.locator('#app > .weekstrip').count(), 0, 'No separate calendar panel');
  const [brand, days, tools, bar] = await Promise.all(['.hisarbrand', '.weekstrip', '.headtools', '.hisarhead'].map(rect));
  assert.ok(brand.x < tools.x && tools.x + tools.width <= bar.x + bar.width + 1);
  assert.equal(await header.locator('.weekday').count(), 5);
  const crest = await rect('.hisarbrand > .crest');
  assert.ok(crest.width >= 36 && crest.width <= 40 && crest.width === crest.height, 'Club crest has balanced prominence');
  assert.ok(Math.abs(crest.y + crest.height / 2 - brand.y - brand.height / 2) <= 1, 'Club crest is vertically centred');
  assert.ok(crest.x + crest.width <= (await rect('.hisarbrand > div')).x, 'Crest does not overlap club information');
  assert.ok(await header.locator('.headtools button').evaluateAll(buttons => buttons.every(button => button.getBoundingClientRect().height >= 44)));
  if (landscape) {
    assert.ok(brand.x + brand.width <= days.x + 1, 'Team stays before calendar');
    assert.ok(days.x + days.width <= tools.x + 1, 'Calendar stays before actions');
    assert.ok(Math.abs(days.x + days.width / 2 - bar.x - bar.width / 2) <= 3, 'Calendar centred');
    assert.ok(bar.height <= 50, 'Single compact row');
  } else {
    assert.ok(days.y >= brand.y + brand.height - 1, 'Phone portrait places calendar in the next row');
  }
};
const assertPaddedTitle = async () => {
  const [toggle, title, arrow] = await Promise.all(['.traytoggle', '.traytoggle small', '.traytoggle i'].map(rect));
  const left = title.x - toggle.x;
  const right = toggle.x + toggle.width - arrow.x - arrow.width;
  assert.ok(left >= 12 && right >= 12 && Math.abs(left - right) <= 1, 'Decision heading and arrow use balanced insets');
};
const assertAgenda = async () => {
  assert.equal(await page.locator('.career-overview .shortcutgrid').count(), 0, 'No repeated home navigation');
  const agenda = page.locator('.newspaper [data-action=showWorld]');
  assert.equal(await agenda.count(), 1, 'Agenda belongs to the newspaper');
  assert.equal(await agenda.innerText(), 'Gündem');
  const [card, button, title] = await Promise.all(['.newspaper', '.newspaper [data-action=showWorld]', '.newspaper small'].map(rect));
  assert.ok(button.x > title.x + title.width - 1 && button.height >= 36 && button.height < 44, 'Agenda uses compact size');
  assert.ok(button.x + button.width <= card.x + card.width && button.y >= card.y);
  assert.ok(button.y + button.height <= (await rect('.newspaper h2')).y + 1, 'Agenda does not overlap headline');
};
const rotate = async (width, height) => {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(350);
};
try {
  await page.goto(server.url);
  await page.getByRole('button', { name: 'Yeni Kariyer' }).tap();
  await page.locator('.brand-opening').waitFor({ state: 'hidden' });
  await page.locator('.decisiontray').waitFor();
  const original = await save();
  const heading = await page.locator('.traytoggle').innerText();
  await rotate(844, 390);
  await assertPaddedTitle();
  const [main, tray, nav] = await Promise.all(['.career-overview', '.decisiontray', '.bottomnav'].map(rect));
  assert.ok(main.x + main.width <= tray.x, 'Decision must sit beside dashboard');
  assert.ok(tray.y + tray.height <= nav.y + 1, 'Decision must clear navigation');
  await checkHeader(true);
  await assertAgenda();
  const header = await rect('.hisarhead');
  assert.ok(header.height <= 50, 'Compact header');
  assert.ok(nav.height <= 50, 'Compact navigation');
  assert.ok((await rect('.stadiumhero')).height <= 150, 'Compact fixture card');
  assert.match(await page.locator('.heroclub small').innerText(), /3 kariyer günü/);
  assert.ok(await page.locator('.traychoices button').evaluateAll(buttons => {
    const heights = buttons.map(button => button.getBoundingClientRect().height);
    return Math.max(...heights) - Math.min(...heights) < 1;
  }), 'Equal-height board choices');
  assert.equal(await save(), original, 'Rotation must not advance career');
  assert.equal(await page.locator('.traytoggle').innerText(), heading);
  await page.locator('.traychoices button').first().tap();
  await page.getByRole('button', { name: 'Günü Tamamla' }).waitFor();
  const office = await save();
  assert.match(await page.locator('.heroclub small').innerText(), /2 kariyer günü/);
  const advance = await rect('.decisiontray .goldbtn');
  assert.ok(advance.height >= 44, 'Advance remains MD');
  assert.ok(await page.locator('.decisiontray .traychoices button:not(.goldbtn)').evaluateAll(buttons => buttons.every(b => getComputedStyle(b).getPropertyValue('--button-height').trim() === '36px')));
  assert.ok(advance.y + advance.height <= (await rect('.decisiontray')).y + (await rect('.decisiontray')).height, 'Advance visible without scrolling on wide phone');
  await page.screenshot({ path: '/tmp/fs-compact-office.png' });
  await page.locator('#app').evaluate(app => {
    app.style.setProperty('--career-safe-left', '60px');
    app.style.setProperty('--career-safe-right', '60px');
    app.style.setProperty('--career-safe-bottom', '21px');
  });
  await checkHeader(true);
  const [insetHeader, insetDock, insetRail] = await Promise.all(['.hisarhead', '.bottomnav', '.career-communication'].map(rect));
  assert.ok(insetHeader.x >= 60 && insetDock.x >= 60);
  assert.ok(insetRail.y + insetRail.height <= insetDock.y, 'Safe-area rail clears the dock');
  await page.screenshot({ path: '/tmp/fs-compact-insets.png' });
  await page.locator('#app').evaluate(app => {
    for (const key of ['left', 'right', 'bottom']) app.style.removeProperty('--career-safe-' + key);
  });

  for (const section of ['league', 'squad', 'plan', 'transfer', 'academy', 'home']) {
    await page.locator(`.bottomnav [data-tab="${section}"]`).tap();
    assert.equal(await page.locator('.bottomnav button[aria-current=page]').getAttribute('data-tab'), section);
    await checkHeader(true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), section);
    if (section === 'transfer') {
      const sizes = await page.locator('.filters button, .sortbar button').evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().height));
      assert.ok(sizes.length > 0 && sizes.every(height => height >= 36 && height < 44), 'Transfer controls use SM');
    }
    if (section === 'squad') {
      const sizes = await page.locator('#app > .player button').evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().height));
      assert.ok(sizes.length > 0 && sizes.every(height => height >= 36), 'Squad controls use compact minimum');
      assert.ok(await page.locator('#app > .player button').evaluateAll(buttons => buttons.every(b => getComputedStyle(b).getPropertyValue('--button-height').trim() === '36px')));
    }
  }
  await rotate(568, 320);
  await checkHeader(true);
  await assertPaddedTitle();
  await assertAgenda();
  assert.ok((await rect('.career-overview')).width > 230);
  await page.getByRole('button', { name: 'Günü Tamamla' }).scrollIntoViewIfNeeded();
  await rotate(390, 844);
  await checkHeader(false);
  await assertAgenda();
  await page.locator('.newspaper [data-action=showWorld]').tap();
  await page.getByRole('heading', { name: 'Kupa & Gündem' }).waitFor();
  await page.locator('.hisarhead .navback').tap();
  await assertAgenda();
  const portrait = await rect('.decisiontray');
  assert.ok(portrait.y > 300, 'Portrait tray returns to bottom');
  assert.match(await page.locator('.traytoggle').innerText(), /10:00 • Teknik Ekip Toplantısı/);
  await assertPaddedTitle();
  await page.locator('.traytoggle').tap();
  assert.equal(await page.locator('.traytoggle').getAttribute('aria-expanded'), 'false');
  await assertPaddedTitle();
  await page.locator('.traytoggle').tap();
  assert.equal(await page.locator('.traytoggle').getAttribute('aria-expanded'), 'true');
  await assertPaddedTitle();
  const a = JSON.parse(office), b = JSON.parse(await save());
  assert.equal(a.day, b.day);
  assert.equal(a.event.kind, b.event.kind);
  await page.screenshot({ path: '/tmp/fs-portrait-office.png' });
  await page.getByRole('button', { name: 'Günü Tamamla' }).tap();
  await page.locator('.traychoices button').first().tap();
  await page.locator('.conversation-feedback').waitFor();
  const matchday = await save();
  assert.match(await page.locator('.heroclub small').innerText(), /Bugün/);
  await rotate(844, 390);
  const [overview, communication, feedback, inbox] = await Promise.all(
    ['.career-overview', '.career-communication', '.conversation-feedback', '.career-inbox'].map(rect)
  );
  assert.ok(overview.x + overview.width <= communication.x, 'Communication stays on the right');
  for (const card of [feedback, inbox]) {
    assert.ok(card.x >= communication.x && card.x + card.width <= communication.x + communication.width + 1);
  }
  assert.ok(feedback.y < inbox.y, 'Feedback precedes inbox');
  const inboxButton = page.locator('.career-inbox [data-action=showInbox]');
  await inboxButton.scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/tmp/fs-compact-communication.png' });
  await inboxButton.tap();
  await page.getByRole('heading', { name: 'Gelen Kutusu' }).waitFor();
  await page.locator('.bottomnav [data-tab=home]').tap();
  await rotate(390, 844);
  assert.equal(await page.locator('.conversation-feedback').count(), 1);
  assert.equal(await page.locator('.career-inbox').count(), 1);
  assert.equal(JSON.parse(await save()).day, JSON.parse(matchday).day);

  assert.deepEqual(errors, []);
  console.log('ok: landscape decision rail, six tabs, compact phone, portrait and career continuity');
} finally {
  await browser.close();
  await server.close();
}
