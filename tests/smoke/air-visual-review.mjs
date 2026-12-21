import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const { nightSkillRecording } = require('../support/night-skill-recordings.cjs');
const output = process.argv[2] ?? 'test-results/air-visual-review';
mkdirSync(output, { recursive: true });
const built = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false,
  lib: { entry: fileURLToPath(new URL('./keeper-fixture.mjs', import.meta.url)), formats: ['iife'], name: 'AirReview' } } });
const script = (Array.isArray(built) ? built[0] : built).output.find(item => item.type === 'chunk').code;
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function renderSequence(kind, direction) {
  const record = { ...nightSkillRecording(kind, direction), reviewSide: true };
  const page = await browser.newPage({ viewport: { width: 640, height: 420 } });
  const report = [];
  try {
    await page.setContent('<!doctype html><style>body{margin:0;background:#223c2a}canvas{display:block;width:100vw;height:100vh}output{position:absolute;left:8px;top:8px;color:white;background:#101a25dc;font:16px system-ui}</style><canvas></canvas><output></output>');
    await page.addScriptTag({ content: script });
    await page.evaluate(value => globalThis.keeperEvidence.install(value), record);
    for (let i = 0; i <= 54; i++) {
      const time = i / 20;
      const sample = await page.evaluate(time => globalThis.keeperEvidence.drawAt(time), time);
      assert.ok(sample.webgl.startsWith('WebGL 2.0'));
      assert.equal(sample.root[0], sample.expectedRoot[0]);
      assert.equal(sample.root[2], sample.expectedRoot[2]);
      report.push(sample);
      await page.screenshot({ path: `${output}/${kind}-${direction}-${String(i).padStart(2, '0')}.png` });
    }
  } finally { await page.close(); }
  writeFileSync(`${output}/${kind}-${direction}.json`, JSON.stringify(report));
}

try {
  for (const kind of ['rainbow', 'juggle']) for (const direction of [-1, 1]) await renderSequence(kind, direction);
} finally { await browser.close(); }
