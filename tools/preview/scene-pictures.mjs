/* The pictures on the cards of the preview page: each scene as the built page opens it, or as the first touch shows it, without the badge and the hint.
     npm run build:preview, then node tools/preview/scene-pictures.mjs [scene…], then build again */
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { pagesServer } from '../../tests/smoke/pages-server.mjs';

const VIEWPORT = { width: 900, height: 520 }, SETTLE_MILLISECONDS = 6000, QUALITY = 78;
const PICTURES = fileURLToPath(new URL('./page/pictures/', import.meta.url));
const SHOWN_BY_A_TOUCH = ['corner-camera', 'corner-header-far'], LOOKS_MILLISECONDS = 1500;
const LEFT_OUT = '.preview-badge{display:none!important}';

const server = await pagesServer('dist-preview', { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const wanted = process.argv.slice(2);

async function takePicture(page, card) {
  const name = (await card.locator('img').getAttribute('src')).replace('pictures/', '');
  if (wanted.length && !wanted.includes(name.replace('.jpg', ''))) return;
  await card.tap();
  const game = page.frameLocator('#field');
  await game.locator('.sim-scene-full, .bottomnav').first().waitFor();
  await page.waitForTimeout(SETTLE_MILLISECONDS);
  if (SHOWN_BY_A_TOUCH.includes(name.replace('.jpg', ''))) { await game.locator('[data-pad=stick]').tap(); await page.waitForTimeout(LOOKS_MILLISECONDS); }
  await game.locator('body').evaluate((body, css) => {
    const style = body.ownerDocument.createElement('style');
    style.textContent = css;
    body.append(style);
  }, LEFT_OUT);
  await page.addStyleTag({ content: '#hint{display:none!important}' });
  await page.locator('#field').screenshot({ path: PICTURES + name, type: 'jpeg', quality: QUALITY });
  await page.locator('#back').tap();
}

try {
  const page = await browser.newPage({ viewport: VIEWPORT, hasTouch: true });
  await page.goto(server.url);
  for (const card of await page.locator('#scenes button').all()) await takePicture(page, card);
} finally {
  await browser.close();
  await server.close();
}
