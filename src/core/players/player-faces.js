/* The face a player wears, in his portraits and in the match (player.face, as text: face-recipe.js). He gets it once,
   when he first appears, nobody else has it, and it stays his through a transfer or a promotion; how it looks changes
   with his age (face-look.js). data/player-faces.json says which names come from where and holds the ready-made faces
   of the starting squad. Pure: the players are passed in. */
import FACE_RECIPE from '../../data/face-recipe.json';
import PLAYER_FACES from '../../data/player-faces.json';
import { clubManBehind, starterBehind } from './career-records.js';
import { makeUnlike, seenAs } from './face-maker.js';
import { faceRecipe, wornFace } from './face-look.js';
import { readRecipe, writeRecipe } from './face-recipe.js';
import { hashProfileSeed } from './player-profiles.js';
import { wearsShirt } from './shirt-numbers.js';

const { names, usualAge, usualOrigin } = PLAYER_FACES;

// until format 18 of the save a face was the number of a ready-made one
const isNumber = face => Number.isInteger(face) && face in PLAYER_FACES.faces;
const hasFace = ({ face }) => typeof face === 'string' || isNumber(face);

function originOf(name) {
  const parts = name.split(' ');
  return Object.keys(names).find(origin => names[origin].some(part => parts.includes(part))) ?? usualOrigin;
}

// a ready-made face becomes his own: it looks today as it was made to look, and ages with him from here
function settled(face, age = usualAge) {
  return isNumber(face) ? writeRecipe({ ...readRecipe(faceRecipe(face)), since: Math.max(0, age - FACE_RECIPE.youngest) }) : face;
}

const newFace = ({ club, id, name, age = usualAge, body }, seen) => makeUnlike({ origin: originOf(name), age, body, seed: hashProfileSeed(`face|${club ?? id}:${name}`) }, seen);

// someone the career does not keep (a team-mate of the training stage) has a steady face by his name
export const ownFaceOf = player => (hasFace(player) ? settled(player.face, player.age) : newFace(player, []));

// faces somebody of this name and age could have, all unlike each other
export function suggestedFaces({ name, age, body }, { count, seed }) {
  const faces = [], origin = originOf(name);
  for (let turn = 0; turn < count; turn++) faces.push(makeUnlike({ origin, age, body, seed: seed + turn * 104729 }, faces.map(seenAs)));
  return faces;
}

// the face to show: his own at the age he is
export const faceOf = player => wornFace(ownFaceOf(player), player.age ?? usualAge);

/* Everyone without a face gets one, as unlike the others here as can be. `alongside` are the people he is seen next to
   without being one of them, as the transfer list is next to our own squad. */
export function giveFaces(players, alongside = []) {
  const waiting = players.filter(player => !hasFace(player));
  if (!waiting.length) return players;
  const seen = [...players, ...alongside].filter(hasFace).map(player => seenAs(ownFaceOf(player)));
  for (const player of waiting) {
    player.face = newFace(player, seen);
    seen.push(seenAs(player.face));
  }
  return players;
}

function giveStartersTheirs(players, starters) {
  for (const player of players) {
    const starter = starterBehind(player, starters);
    if (starter && !hasFace(player)) player.face = settled(starter.face, player.age);
  }
}

// a wonderkid is on the transfer list and at his club at the same time: one man, one face
function matchWonderkids(market, rivals) {
  for (const offer of market) {
    const himself = clubManBehind(offer, rivals);
    if (himself) offer.face = himself.face;
  }
}

function giveEveryoneElse({ squad, clubs = {}, market = [], academy = [] }) {
  const ours = giveFaces(squad.filter(wearsShirt)), rivals = Object.values(clubs);
  giveFaces(squad);
  rivals.forEach(club => giveFaces(club));
  matchWonderkids(market, rivals.flat());
  giveFaces(academy, ours);
  giveFaces(market, ours);
}

/* Faces for a career saved before players had them. The starting squad's players get their own (data/squad.json). */
export function giveCareerFaces(people, starters) {
  giveStartersTheirs(people.squad, starters);
  giveEveryoneElse(people);
}

/* For a career whose players shared the ready-made faces. Our own players keep theirs; elsewhere the first to wear a
   face keeps it, and whoever looked like him gets one of his own. */
export function partSharedFaces(people) {
  const { squad, clubs = {}, market = [], academy = [] } = people, taken = new Set();
  function keep(player) {
    taken.add(player.face);
    player.face = settled(player.face, player.age);
  }
  squad.filter(({ face }) => isNumber(face)).forEach(keep);
  for (const player of [...Object.values(clubs).flat(), ...academy, ...market]) {
    if (!isNumber(player.face)) continue;
    if (taken.has(player.face)) delete player.face; else keep(player);
  }
  giveEveryoneElse(people);
}
