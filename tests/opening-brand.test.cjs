const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');

const read = path => readFileSync(join(__dirname, '..', path), 'utf8');

test('the opening belongs to the app shell, not a standalone interactive demo', () => {
  const html = read('src/index.html');
  const opening = html.match(/<div class="brand-opening" aria-hidden="true">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(opening);
  assert.match(opening, /FUTBOL STORY/);
  assert.doesNotMatch(opening, /<button|\sonclick=/i);
  assert.match(html, /<div id="app"><\/div><script type="module" src="main\.js"><\/script>/);
});

test('the opening is decorative, dismisses itself and skips reduced motion', () => {
  const css = read('src/ui/brand-opening.css');
  assert.match(css, /pointer-events:\s*none/);
  assert.match(css, /@keyframes brand-opening-exit[\s\S]*?100%\s*\{[^}]*visibility:\s*hidden/);
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*?display:\s*none/);
});

test('the 3.2-second kick sends the ball left and settles on the ball-free mark', () => {
  const css = read('src/ui/brand-opening.css');
  const html = read('src/index.html');
  assert.match(css, /--brand-opening-duration:\s*3\.2s/);
  assert.match(css, /@keyframes brand-opening-ball[\s\S]*?translate\(-1150px/);
  assert.match(css, /@keyframes brand-opening-final[\s\S]*?95%, 100%\s*\{ opacity: 1/);
  assert.match(html, /class="brand-opening-final"[\s\S]*?<\/g>\s*<g class="brand-opening-ball"/);
});


test('the opening keeps both fill and stroke on the same element', () => {
  const html = read('src/index.html');
  assert.match(html, /style="fill:var\(--brand-violet\);stroke:var\(--brand-ivory\)"/);
  assert.doesNotMatch(html, /<[^>]+\sstyle="[^"]+"[^>]+\sstyle="/);
});
