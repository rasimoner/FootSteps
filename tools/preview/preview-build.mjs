/* A preview of an unreleased version (`npm run build:preview`), to try on a phone before a release. It is published
   from a repository of its own, so it sits next to the live game at the same address: https://rasimoner.github.io/.
   It therefore takes nothing of the live game: its own folder, its own names in the browser's storage (the commit
   given to the game switches them, src/core/storage-names.js), no offline worker. Every screen says what it is. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const PREVIEW_BASE = '/footsteps-onizleme/';
const LABEL = 'ÖNİZLEME', SHORT_NAME = 'Önizleme', HASH_LENGTH = 7;

// The commit the preview was built from; "+" after it: with changes that are in no commit.
export function previewCommit(root) {
  return execFileSync('git', ['describe', '--always', '--exclude=*', `--abbrev=${HASH_LENGTH}`, '--dirty=+'], { cwd: root, encoding: 'utf8' }).trim();
}

function replaceOnce(text, from, to) {
  if (text.split(from).length !== 2) throw new Error(`the preview expected exactly one ${JSON.stringify(from)} in the page`);
  return text.replace(from, to);
}

const markedPage = (page, badge) => [
  ['<title>', `<title>${LABEL} `],
  ['name="apple-mobile-web-app-title" content="FootSteps"', `name="apple-mobile-web-app-title" content="${SHORT_NAME}"`],
  ['</head>', '<link rel="stylesheet" href="./ui/preview-badge.css"></head>'],
  ['<body>', `<body><div class="preview-badge" role="note">${badge}</div>`],
].reduce((text, [from, to]) => replaceOnce(text, from, to), page);

/* The page and the manifest of a preview. stamp fills in what every build fills in (the version, the theme colours). */
export function previewPage({ version, commit, stamp }) {
  let outDir;
  return {
    name: 'footsteps-preview',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
    // before Vite reads the page, so the badge's styles are built with the others
    transformIndexHtml: { order: 'pre', handler: page => markedPage(stamp(page), `${LABEL} ${version} · ${commit}`) },
    closeBundle() {
      const file = join(outDir, 'manifest.json'), manifest = JSON.parse(stamp(readFileSync(file, 'utf8')));
      writeFileSync(file, JSON.stringify({ ...manifest, name: `${LABEL} ${manifest.name}`, short_name: SHORT_NAME }, null, 2) + '\n');
    },
  };
}
