import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const { recordScorpionScenario } = require('../support/scorpion-fixture.cjs');
const { timing } = require('../../src/data/match-sim-scorpion.json');
// From the save: he is on his feet until he throws himself forward, and again once he has got up.
const SETS_OFF = -timing.lead, IS_UP_AGAIN = timing.land + timing.settle + timing.kneel + timing.stand;
const HIGHEST_STANDING_BOOT = .03, DEEPEST_BOOT = -.02;
const evidence = process.env.SCORPION_EVIDENCE || 'test-results/scorpion';
mkdirSync(evidence, { recursive: true });
const result = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false,
  lib: { entry: fileURLToPath(new URL('./scorpion-page.mjs', import.meta.url)), formats: ['es'] } } });
const script = (Array.isArray(result) ? result[0] : result).output.find(item => item.type === 'chunk').code;
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = [];
try {
  for (const direction of [-1, 1]) report.push(await capture(direction));
  writeFileSync(`${evidence}/verification.json`, JSON.stringify(report, null, 2));
} finally { await browser.close(); }

async function capture(direction) {
  const recording = recordScorpionScenario(direction);
  const save = recording.events.find(event => event.kind === 'scorpion' && event.type === 'save');
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  try {
    await page.setContent('<!doctype html><style>body{margin:0;background:#223c2a}canvas{display:block;width:100vw;height:100vh}output{position:absolute;left:8px;top:8px;color:white;background:#101a25dc}</style><canvas></canvas><output></output>');
    await page.addScriptTag({ content: script, type: 'module' });
    await page.waitForFunction(() => globalThis.scorpionEvidence);
    await page.evaluate(value => globalThis.scorpionEvidence.install(value),recording);
    const samples = [];
    for (const offset of [-.55, -.3, 0, .4, .95, 1.75]) {
      const sample = await page.evaluate(([time, keeperId]) => globalThis.scorpionEvidence.drawAt(time, keeperId), [save.time + offset, recording.keeperId]);
      assert.ok(sample.webgl.startsWith('WebGL 2.0'));
      checkPlace(sample, offset);
      await page.screenshot({path:`${evidence}/${direction}-${offset}.png`});
      samples.push(sample);
    }
    const gap = heelGap(samples[2], save);
    assert.ok(gap < .3, `actual WebGL heel gap ${gap}m`);
    console.log(`WebGL ${direction}: heel gap ${gap.toFixed(3)}m, boots over the grass ${samples.map(({ lowestBoot }) => `${(lowestBoot * 100).toFixed(1)}cm`).join(' ')}`);
    return { direction, seed:recording.seed, save, gap, samples };
  } finally { await page.close(); }
}

// Where he is comes from the match. How high the root of his model is does not: it goes up as he bends his knees, so his boots tell whether he is on the grass.
function checkPlace({ root, expectedRoot, lowestBoot }, offset) {
  assert.equal(root[0], expectedRoot[0]);
  assert.equal(root[2], expectedRoot[2]);
  assert.ok(lowestBoot >= DEEPEST_BOOT, `${offset} s from the save a boot is ${-lowestBoot} m deep in the grass`);
  const stands = offset <= SETS_OFF || offset >= IS_UP_AGAIN;
  assert.ok(!stands || lowestBoot <= HIGHEST_STANDING_BOOT, `${offset} s from the save he stands ${lowestBoot} m above the grass`);
}

function heelGap(sample, save) {
  const contact = [save.toPos.x,save.height+.11,save.toPos.y];
  return Math.min(...['LeftFoot','RightFoot'].map(name=>Math.hypot(...sample.bones[name].map((value,index)=>value-contact[index]))));
}
