const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { locate, SRC } = require('../../tests/support/game.cjs');

const MODULES = ['simulation-state.js', 'ball-state.js', 'simulation-step.js', 'simulation-checkpoint.js', 'ball-events.js', 'scenario.js', 'team-control.js',
  'continuous-playback.js', 'playback-frames.js', 'derby-input.js', 'scene-frame.js'];

/* The engine, the player's controls and the scene sampler in one native bundle, so a whole match with a scripted
   keyboard runs at full speed. The tests' module loader is several times slower. */
async function loadStrikeGame() {
  const entry = MODULES.map(name => `export * from ${JSON.stringify(path.join(SRC, locate(name)))};`).join('\n');
  const { build } = await import('vite');
  const result = await build({ configFile: false, logLevel: 'silent',
    plugins: [{ name: 'strike-report', resolveId: id => id.endsWith('strike-report-entry') ? '\0strike-report-entry' : null,
      load: id => id === '\0strike-report-entry' ? entry : null }],
    build: { write: false, minify: false, lib: { entry: 'strike-report-entry', formats: ['es'] } },
  });
  const output = Array.isArray(result) ? result[0] : result;
  return importBundle(output.output[0].code);
}

// From a file, not a data URL: an error then names a line instead of printing the whole bundle.
async function importBundle(code) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'strike-report-'));
  try {
    const file = path.join(folder, 'game.mjs');
    fs.writeFileSync(file, code);
    return await import(pathToFileURL(file).href);
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
}

module.exports = { loadStrikeGame };
