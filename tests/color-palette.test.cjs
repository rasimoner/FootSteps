const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');

const root = join(__dirname, '..');
const source = join(root, 'src');
const read = name => readFileSync(join(root, name), 'utf8');
const palette = read('src/ui/color.css');
const paletteTokens = new Set([...palette.matchAll(/^\s*(--[\w-]+):/gm)].map(([, token]) => token));

test('the static paint table is synchronized with the only palette source', async () => {
  const { generatePaintColors } = await import('../tools/colors/sync-paint-colors.mjs');
  assert.equal(read('src/core/paint-colors.generated.js'), generatePaintColors(palette), 'run npm run colors:sync');
});

test('all authored stylesheets reference central colors instead of hard-coded swatches', () => {
  for (const file of readdirSync(source, { recursive: true }).filter(file => file.endsWith('.css') && file !== 'ui/color.css')) {
    const css = readFileSync(join(source, file), 'utf8');
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(\s*\d/i, file);
    for (const [, token] of css.matchAll(/var\((--(?:palette|brand|career)-[\w-]+)/g)) {
      assert.ok(paletteTokens.has(token) || css.includes(token + ":"), `${file}: missing ${token}`);
    }
  }
});

test('the game, laboratory and Santra share the same palette', () => {
  assert.match(read('src/index.html'), /href="\.\/ui\/color\.css"/);
  for (const stylesheet of ['lab/laboratory.css', 'santra/pilot.css']) {
    assert.match(read('src/core/presentation/' + stylesheet), /@import "\.\.\/\.\.\/\.\.\/ui\/color\.css"/);
  }
});
