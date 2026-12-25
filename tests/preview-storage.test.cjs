/* A preview of an unreleased version may be served from an address that another version uses, and a browser keeps one
   storage per address. So nothing a preview does may read, write or delete what the live game keeps there. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame, gameSources } = require('./support/game.cjs');

const PREVIEW = { PREVIEW_COMMIT: 'abc1234' }, OLD_CAREER = fs.readFileSync(path.join(__dirname, 'fixtures/saves/generated/mid-season.json'), 'utf8');
const isLive = name => /^msv4|^footsteps-portraits/.test(name);

// The live player's storage, which reports whoever so much as looks at a live name.
class WatchedStorage extends Map {
  constructor(entries) { super(entries); this.touched = []; }
  get(name) { this.note(name); return super.get(name); }
  set(name, value) { this.note(name); return super.set(name, value); }
  delete(name) { this.note(name); return super.delete(name); }
  note(name) { if (isLive(name)) this.touched?.push(name); }
}

const liveCareer = () => new Map([['msv4', OLD_CAREER], ['msv4-v71-backup', 'an older career'], ['msv4-before-import', 'a replaced career']]);

function previewBeside(live) {
  const storage = new WatchedStorage(live);
  storage.touched.length = 0;
  return loadGame({ storage, env: PREVIEW, quiet: true });
}

const ownNames = storage => [...storage.keys()].filter(name => !isLive(name)).sort();

test('the live game keeps the names it always had', () => {
  const game = loadGame();
  game.run('S=fresh();S.matchSalt=1;init();save()');
  assert.deepEqual([...game.storage.keys()], ['msv4']);
  assert.equal(game.api.storedName('footsteps-portraits'), 'footsteps-portraits');
});

test('a preview does not find the live career, and keeps its own beside it', () => {
  const live = liveCareer(), game = previewBeside(live);
  assert.equal(game.run('S'), null, 'the preview opens without a career');
  game.run('S=fresh();S.matchSalt=1;init();save()');
  assert.deepEqual(ownNames(game.storage), ['onizleme:msv4']);
  assert.ok(previewBeside(game.storage).run('S.players.length') > 0, 'and finds it again when it is opened next time');
  assert.deepEqual(game.storage.touched, []);
  for (const [name, value] of live) assert.equal(Map.prototype.get.call(game.storage, name), value);
});

test('opening an old career, importing one and starting over in a preview leave every live record alone', async () => {
  const live = liveCareer(), game = previewBeside(new Map([...live, ['onizleme:msv4', OLD_CAREER]]));
  assert.ok(game.storage.has('onizleme:msv4-v71-backup'), 'the backup of an old career goes to the preview');
  game.ctx.__file = { size: OLD_CAREER.length, text: async () => OLD_CAREER };
  await game.run('importCareer(__file)');
  assert.ok(game.storage.has('onizleme:msv4-before-import'));
  game.run('confirmResetCareer()');
  assert.equal(game.storage.has('onizleme:msv4'), false, 'the preview forgets its own career');
  assert.deepEqual(game.storage.touched, []);
  for (const [name, value] of live) assert.equal(Map.prototype.get.call(game.storage, name), value);
});

test('no module names a place in the browser storage on its own', () => {
  for (const { file, code } of gameSources({ layers: ['clock', 'view', '3d'] })) {
    for (const [use, name] of code.matchAll(/(?:localStorage|sessionStorage)\.\w+\(\s*([^,)]*)|indexedDB\.\w+\(\s*([^,)]*)/g).map(found => [found[0], found[1] ?? found[2]]))
      assert.match(name, /^(?:storedName\(|SAVE_KEY$|backupName\b|ALBUM_NAME$)/, `${file}: ${use}`);
    assert.doesNotMatch(code, /\b(?:localStorage|sessionStorage)\s*(?:\[|\.(?!getItem\b|setItem\b|removeItem\b))/, `${file} reaches the storage by a property`);
  }
});
