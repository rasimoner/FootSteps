/* Close pictures of a recorded stretch of a match, drawn by the game's own 3D view, one strip for each stretch.
     node tools/film-strip/draw-film.mjs <film.json> <folder>
   film.json is a list of { name, match, frames, times, ids, size, distance, height, angle }: the frames as the match
   captures them, the moments to show, the players to look at ("ball" among them has the camera follow the ball) and where the
   camera stands (metres, radians). With `goalAt`, the moment of a goal, the pictures are those of its replay. */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)), [recording, folder] = process.argv.slice(2);
const view = resolve(process.env.FILM_VIEW ?? ROOT);
const PAGE = `<!doctype html><canvas></canvas><script type="module" src="/@fs${view}/tools/film-strip/film-page.js"></script>`;

const servePage = { name: 'film-page', configureServer(server) {
  server.middlewares.use('/film.html', (request, response) => { response.setHeader('content-type', 'text/html'); response.end(PAGE); });
} };
const server = await createServer({ configFile: false, root: join(view, 'src'), publicDir: join(view, 'public'), logLevel: 'error', plugins: [servePage],
  server: { port: 0, fs: { strict: false }, hmr: false, watch: null }, cacheDir: join(folder, '.vite') });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function drawStrip(film) {
  const tab = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  tab.on('pageerror', error => console.error(error.message));
  await tab.goto(`${server.resolvedUrls.local[0]}film.html`);
  await tab.waitForFunction(() => globalThis.filmReady);
  const pictures = await tab.evaluate(async told => globalThis.drawFilm(told), film);
  await tab.setContent(`<style>body{margin:0;display:grid;align-content:start;grid-template-columns:repeat(${film.columns ?? 5},max-content);gap:4px;background:#111;font:16px sans-serif;color:#fff}figure{margin:0;position:relative}figcaption{position:absolute;left:6px;top:4px;text-shadow:0 0 3px #000}</style>`
    + pictures.map(({ time, picture }) => `<figure><img src="${picture}"><figcaption>${time.toFixed(2)}</figcaption></figure>`).join(''));
  await tab.locator('body').screenshot({ path: join(folder, `${film.name}.png`) });
  await tab.close();
}

mkdirSync(folder, { recursive: true });
try {
  for (const film of JSON.parse(readFileSync(recording, 'utf8'))) await drawStrip(film);
} finally {
  await browser.close();
  await server.close();
}
