import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const { nightSkillRecording } = require('../support/night-skill-recordings.cjs');
const evidence = 'test-results/night-skills';
mkdirSync(evidence, { recursive: true });
const built = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false,
  lib: { entry: fileURLToPath(new URL('./keeper-fixture.mjs', import.meta.url)), formats: ['iife'], name: 'ContactFixture' } } });
const script = (Array.isArray(built) ? built[0] : built).output.find(item => item.type === 'chunk').code;
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = [];
async function inspectSkill(kind, direction) {
  const record = nightSkillRecording(kind, direction);
  const page = await browser.newPage({ viewport: direction > 0 ? { width: 844, height: 390 } : { width: 390, height: 844 } });
  try {
    await page.setContent('<!doctype html><style>body{margin:0;background:#223c2a}canvas{display:block;width:100vw;height:100vh}output{position:absolute;left:8px;top:8px;color:white;background:#101a25dc}</style><canvas></canvas><output></output>');
    await page.addScriptTag({ content: script });
    await page.evaluate(value=>globalThis.keeperEvidence.install(value),record);
    const t = record.contact.time;
    const samples = [];
    for(const [tag,time] of [['before',Math.max(0,t-.2)],['contact',t],['after',t+.45]]) {
      const sample=await page.evaluate(time=>globalThis.keeperEvidence.drawAt(time),time);
      assert.ok(sample.webgl.startsWith('WebGL 2.0'), 'real WebGL2');
      assert.ok(Math.abs(sample.root[0]-sample.expectedRoot[0])<1e-6 && Math.abs(sample.root[2]-sample.expectedRoot[2])<1e-6, 'no world root teleport');
      await page.screenshot({path:`${evidence}/${kind}-${direction}-${tag}.png`});
      samples.push(sample);
    }
    const gap = Math.min(...['LeftFoot','RightFoot','LeftToeBase','RightToeBase'].map(name=>Math.hypot(...samples[1].bones[name].map((v,index)=>v-record.contact.point[index]))));
    assert.ok(gap<.30,`${kind} direction ${direction} real WebGL boot gap ${gap}m`);
    report.push({kind,direction,contact:record.contact,gap,webgl:samples[1].webgl});
    console.log(`${kind} ${direction}: real WebGL boot gap ${gap.toFixed(3)}m`);
  } finally { await page.close(); }
}

try {
  for (const kind of ['rainbow','juggle','flairnutmeg','bicycle','pirouette']) {
    for (const direction of [-1,1]) await inspectSkill(kind,direction);
  }
} finally {
  writeFileSync(`${evidence}/verification.json`,JSON.stringify(report,null,2));
  await browser.close();
}
