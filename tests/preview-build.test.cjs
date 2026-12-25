/* `npm run build:preview` publishes an unreleased version next to the live game (its own folder at the same address).
   What a player sees must say so on every screen, and it must install nothing that outlives the visit. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { build, buildPreview, ROOT } = require('./support/build.cjs');
const { version } = require('../package.json');

const git = (...options) => spawnSync('git', options, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
const commit = git('describe', '--always', '--exclude=*', '--abbrev=7', '--dirty=+');
const scripts = built => built.files.filter(file => /\.m?js$/.test(file)).map(file => built.read(file)).join('\n');

test('a preview lives in its own folder, never under the live game', () => {
  const preview = buildPreview(), page = preview.read('index.html');
  assert.match(page, /src="\/footsteps-onizleme\/app\/index-[\w-]+\.js"/);
  for (const file of preview.files.filter(name => /\.(?:html|css|m?js|json)$/.test(name)))
    assert.doesNotMatch(preview.read(file), /["'(`]\/FootSteps\//, `${file} asks for a file of the live game`);
});

test('a preview says what it is: the version and the commit on the page, "Önizleme" where the phone shows a name', () => {
  const preview = buildPreview(), page = preview.read('index.html'), manifest = JSON.parse(preview.read('manifest.json'));
  assert.match(page, new RegExp(`<div class="preview-badge"[^>]*>ÖNİZLEME ${version} · ${commit.replace('+', '\\+')}</div>`));
  assert.match(page, /<title>ÖNİZLEME /);
  assert.match(page, /name="apple-mobile-web-app-title" content="Önizleme"/);
  assert.equal(manifest.short_name, 'Önizleme');
  assert.match(manifest.name, /^ÖNİZLEME /);
});

test('a preview keeps its things under names of its own, and has no offline worker and no laboratory', () => {
  const preview = buildPreview();
  assert.match(scripts(preview), /onizleme:/);
  assert.doesNotMatch(scripts(preview), /serviceWorker\.register|caches\.(?:open|delete|keys)/);
  assert.deepEqual(preview.files.filter(file => /^(?:sw\.js|lab)/.test(file)), []);
});

test('the release has none of it', () => {
  const release = build();
  assert.ok(release.files.includes('sw.js'));
  assert.doesNotMatch(release.read('index.html'), /preview-badge|ÖNİZLEME|footsteps-onizleme/);
  assert.doesNotMatch(release.read('manifest.json'), /nizleme/i);
  for (const file of release.files.filter(name => name.endsWith('.css'))) assert.doesNotMatch(release.read(file), /preview-badge/);
  assert.match(scripts(release), /serviceWorker\.register/);
  assert.doesNotMatch(scripts(release), /onizleme/);
});
