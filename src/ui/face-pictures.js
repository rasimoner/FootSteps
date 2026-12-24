/* Where the picture of a face comes from: the ready-made ones the starting squad begins with, those already taken, the
   device's album (portrait-store.js), and else the studio (core/presentation/portraits), which photographs one face
   after another while the game goes on. A device that cannot draw one shows the ready-made face most like his. */
import PLAYER_FACES from '../data/player-faces.json';
import PORTRAIT_STUDIO from '../data/portrait-studio.json';
import { lookOf } from '../core/players/face-look.js';
import { unlikeness } from '../core/players/face-maker.js';
import { writeRecipe } from '../core/players/face-recipe.js';
import { storedPortrait, storePortrait } from './portrait-store.js';

const { faces } = PLAYER_FACES, { quality, closeAfterMs } = PORTRAIT_STUDIO;
const readyMade = number => `assets/portraits/face-${String(number).padStart(2, '0')}.webp`;

// what can be seen of a face, whichever recipe and age it comes from
const asSeen = face => JSON.stringify(lookOf(face), (name, value) => (['looks', 'since', 'balding', 'greying'].includes(name) ? undefined : value));
let shownBy = null;
function readyMadeOf(face) {
  shownBy ??= new Map(faces.map((recipe, number) => [asSeen(recipe), number]));
  return shownBy.get(asSeen(face));
}

const nearestReadyMade = face => faces.map((recipe, number) => ({ number, apart: unlikeness(writeRecipe(lookOf(face)), recipe) }))
  .reduce((nearest, other) => (other.apart < nearest.apart ? other : nearest)).number;

const known = new Map(), awaited = new Map();

// the picture if it is at hand, for a screen that is just being drawn
export function pictureAtHand(face) {
  if (!known.has(face) && readyMadeOf(face) !== undefined) known.set(face, readyMade(readyMadeOf(face)));
  return known.get(face) ?? null;
}

let studio = null, leaving = null;
const openStudio = () => (studio ??= import('../core/presentation/portraits/portrait-studio.js').then(module => module.openPortraitStudio()));

// Its graphics memory is given back when nobody has been waiting for a while, and at once when it has failed.
function leaveStudio(afterMs) {
  clearTimeout(leaving);
  leaving = setTimeout(async () => {
    const left = studio;
    studio = null;
    (await left?.catch(() => null))?.close();
  }, afterMs);
}

async function photograph(face) {
  clearTimeout(leaving);
  let wait = 0;
  try {
    const canvas = await (await openStudio()).photograph(face);
    wait = closeAfterMs;
    return await developed(face, canvas);
  } finally {
    leaveStudio(wait);
  }
}

async function developed(face, canvas) {
  const picture = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
  if (!picture) throw new Error('The portrait could not be written down.');
  storePortrait(face, picture);
  return picture;
}

// One face at a time, so that a list can still be scrolled while its pictures are taken.
let queue = Promise.resolve();
const inTurn = work => (queue = queue.then(work, work));

async function find(face) {
  const picture = await storedPortrait(face) ?? await inTurn(() => photograph(face));
  return URL.createObjectURL(picture);
}

export function pictureOf(face) {
  if (!awaited.has(face)) {
    awaited.set(face, find(face).catch(() => readyMade(nearestReadyMade(face))).then(address => {
      known.set(face, address);
      awaited.delete(face);
      return address;
    }));
  }
  return awaited.get(face);
}
