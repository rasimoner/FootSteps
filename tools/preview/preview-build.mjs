/* A preview of an unreleased version (`npm run build:preview`), to try on a phone before a release: one folder that is
   published as a private page on claude.ai, never on the live site. Its first page (page/index.html) offers scenes to
   try, the saved matches of page/saves, and opens the game, game.html, inside itself. The game takes nothing of a live game:
   the commit it is given switches its names in the browser's storage (src/core/storage-names.js) and leaves out the
   offline worker. Every screen says the version and the commit. */
import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FIRST_PAGE = fileURLToPath(new URL('./page', import.meta.url));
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

/* The game's page and the first page of a preview. stamp fills in what every build fills in (the version, the theme colours). */
export function previewPage({ version, commit, stamp }) {
  let outDir;
  const rewrite = (name, change) => writeFileSync(join(outDir, name), change(readFileSync(join(outDir, name), 'utf8')));
  return {
    name: 'footsteps-preview',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
    // before Vite reads the page, so the badge's styles are built with the others
    transformIndexHtml: { order: 'pre', handler: page => markedPage(stamp(page), `${LABEL} ${version} · ${commit}`) },
    closeBundle() {
      rewrite('manifest.json', text => JSON.stringify(markedManifest(JSON.parse(stamp(text))), null, 2) + '\n');
      renameSync(join(outDir, 'index.html'), join(outDir, 'game.html'));
      cpSync(FIRST_PAGE, outDir, { recursive: true });
      rewrite('index.html', page => stamp(page).replaceAll('%COMMIT%', commit));
    },
  };
}

const markedManifest = manifest => ({ ...manifest, name: `${LABEL} ${manifest.name}`, short_name: SHORT_NAME });
