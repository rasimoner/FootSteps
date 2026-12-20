const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');

const read = name => readFileSync(join(__dirname, '..', name), 'utf8');

test('the palette is shared by opening and career without literal UI colors in their rules', () => {
  assert.match(read('src/ui/color.css'), /--brand-violet:\s*#6512f0/i);
  assert.match(read('src/index.html'), /color\.css.*career-welcome\.css.*career-theme\.css/);
  for (const file of ['brand-opening', 'career-welcome', 'career-theme']) {
    assert.doesNotMatch(read(`src/ui/${file}.css`), /#[0-9a-f]{3,8}\b/i);
  }
});

test('a match never carries the career theme', () => {
  const app = read('src/modes/manager/app.js');
  assert.match(app, /classList\.toggle\("career-theme", !!S && !M\)/);
  assert.match(read('src/ui/career-theme.css'), /\.career-theme \.bottomnav/);
  assert.doesNotMatch(read('src/ui/career-theme.css'), /\.in-match|\.match-mode/);
});
