const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const postcss = require('postcss');
const { build } = require('./support/build.cjs');

const root = join(__dirname, '..');
const source = join(root, 'src');
const read = file => readFileSync(join(root, file), 'utf8');

test('mobile-first breakpoints are ordered and their ranges have a common source', async () => {
  const { mediaQueries } = await import('../tools/styles/responsive-breakpoints.mjs');
  assert.deepEqual(['sm', 'md', 'lg', 'xl'].map(size => mediaQueries['--bp-' + size]),
    ['(min-width: 540px)', '(min-width: 740px)', '(min-width: 1024px)', '(min-width: 1280px)']);
  assert.equal(mediaQueries['--bp-below-md'], '(max-width: 739px)');
});

test('responsive aliases expand in compound media and named container rules', async () => {
  const { responsiveBreakpoints } = await import('../tools/styles/responsive-breakpoints.mjs');
  const css = '@media (orientation: landscape) and (--bp-sm) and (--bp-below-md){a{display:block}}'
    + '@container career-header (--career-header-compact){a{display:none}}';
  const result = await postcss([responsiveBreakpoints()]).process(css, { from: undefined });
  assert.equal(result.css, '@media (orientation: landscape) and (min-width: 540px) and (max-width: 739px){a{display:block}}'
    + '@container career-header (max-width: 690px){a{display:none}}');
  await assert.rejects(async () => postcss([responsiveBreakpoints()]).process('@media (--typo){a{display:block}}', { from: undefined }), /Unknown responsive breakpoint/);
});

test('authored CSS and injected styles use named size queries rather than raw pixel thresholds', () => {
  const rawSizeQuery = /@(?:media|container)\b[^{}]*\(\s*(?:(?:min-|max-)?(?:width|height)\s*[:<>=]|[\d.]+(?:px|em|rem)\s*[<>=])/;
  for (const file of readdirSync(source, { recursive: true }).filter(file => /\.(css|js|html)$/.test(file))) {
    assert.doesNotMatch(readFileSync(join(source, file), 'utf8'), rawSizeQuery, file);
  }
});

test('all published styles contain ordinary browser media queries, with no unresolved aliases', () => {
  const built = build();
  const files = built.files.filter(file => file.endsWith('.css'));
  for (const file of files) {
    assert.doesNotMatch(built.read(file), /@(?:media|container)\b[^{}]*\(--[\w-]+\)/, file);
  }
  const css = files.map(file => built.read(file)).join('\n');
  for (const width of [540, 740]) {
    assert.match(css, new RegExp('(?:min-width:\\s*|width>=)' + width + 'px'));
  }
  assert.match(built.read('lab/laboratory.css'), /(?:min-width:\s*|width>=)650px/);
  assert.match(read('postcss.config.mjs'), /responsiveBreakpoints/);
});
