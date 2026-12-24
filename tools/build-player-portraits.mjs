/* Takes the portraits that are there before the game has taken any itself (public/assets/portraits): one picture per
   ready-made face of src/data/player-faces.json, the shirt below them in layers that take any club's colours and the
   outline of a face still to come (src/ui/player-portrait.css). Run it again after the heads, the kit or the studio
   change, and raise the edition in src/data/portrait-studio.json so that devices take theirs again too.
   usage: node tools/build-player-portraits.mjs [face numbers]
   SMOKE_CHROMIUM names the browser when Playwright has none of its own, as for the smoke tests. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url)), folder = join(root, 'public/assets/portraits');
const { faces } = JSON.parse(readFileSync(join(root, 'src/data/player-faces.json'), 'utf8'));
const chosen = process.argv.slice(2).map(Number), CLOSE_CROPPED = 42;

const studioPage = { name: 'studio-page', configureServer({ middlewares }) {
  middlewares.use('/studio', (_, response) => response.setHeader('content-type', 'text/html')
    .end('<!doctype html><title>Portrait studio</title><script type="module" src="/tools/player-portraits/studio.js"></script>'));
} };

function save(name, picture) {
  const bytes = Buffer.from(picture, 'base64');
  writeFileSync(join(folder, `${name}.webp`), bytes);
  return bytes.length;
}

async function takePortraits(page) {
  let total = 0;
  if (!chosen.length) {
    for (const [name, picture] of Object.entries(await page.evaluate(() => window.portraitStudio.shirt()))) total += save(name, picture);
    total += save('head', await page.evaluate(face => window.portraitStudio.outline(face), CLOSE_CROPPED));
  }
  for (const face of chosen.length ? chosen : faces.keys()) {
    total += save(`face-${String(face).padStart(2, '0')}`, await page.evaluate(index => window.portraitStudio.face(index), face));
  }
  return total;
}

mkdirSync(folder, { recursive: true });
const server = await createServer({ configFile: false, root, publicDir: false, appType: 'custom', logLevel: 'error', plugins: [studioPage],
  server: { host: '127.0.0.1', port: 0, forwardConsole: false } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', error => console.error(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/studio`);
  await page.waitForFunction(() => window.portraitStudio);
  console.log(`${Math.round(await takePortraits(page) / 1024)} KB in ${folder}`);
} finally {
  await browser.close();
  await server.close();
}
