/* Portraits that were taken once, kept on the device (IndexedDB), so the next time the game opens they are there at
   once. A new edition of the studio (data/portrait-studio.json) starts an empty album, and the oldest pictures make
   room when it is full. Without storage every picture is simply taken again. */
import PORTRAIT_STUDIO from '../data/portrait-studio.json';
import { storedName } from '../core/storage-names.js';

const { edition, kept, patienceMs } = PORTRAIT_STUDIO, ALBUM = 'pictures';

const settled = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

function openAlbum() {
  const request = indexedDB.open(storedName('footsteps-portraits'), edition);
  request.onupgradeneeded = () => {
    const { result: database } = request;
    if (database.objectStoreNames.contains(ALBUM)) database.deleteObjectStore(ALBUM);
    database.createObjectStore(ALBUM, { keyPath: 'face' }).createIndex('taken', 'taken');
  };
  return settled(request);
}

let opened = null;
const album = async mode => (await (opened ??= openAlbum())).transaction(ALBUM, mode).objectStore(ALBUM);

async function look(face) {
  try { return (await settled((await album('readonly')).get(face)))?.picture ?? null; } catch { return null; }
}

// some browsers leave the first question to their storage unanswered: nobody waits for that
export const storedPortrait = face => Promise.race([look(face), new Promise(resolve => { setTimeout(resolve, patienceMs, null); })]);

async function makeRoom(pictures) {
  const surplus = await settled(pictures.count()) - kept;
  if (surplus > 0) for (const face of await settled(pictures.index('taken').getAllKeys(null, surplus))) pictures.delete(face);
}

export async function storePortrait(face, picture) {
  try {
    const pictures = await album('readwrite');
    pictures.put({ face, picture, taken: Date.now() });
    await makeRoom(pictures);
  } catch { /* full or closed to the game: the picture lives until the game is closed */ }
}
