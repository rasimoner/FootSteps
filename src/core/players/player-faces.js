/* Which of the fictional faces a player wears, in his portraits and in the match (player.face). He gets it once,
   when he first appears, and it stays his through a transfer or a promotion. data/player-faces.json says whom each
   face suits: where his name comes from and his age. Pure: the players are passed in. */
import PLAYER_FACES from '../../data/player-faces.json';
import { R } from '../random.js';
import { hashProfileSeed } from './player-profiles.js';
import { wearsShirt } from './shirt-numbers.js';

const { faces: looks, names, usualAge, usualOrigin, squadWeight } = PLAYER_FACES;

const hasFace = player => Number.isInteger(player.face) && player.face in looks;

function originOf(name) {
  const parts = name.split(' ');
  return Object.keys(names).find(origin => names[origin].some(part => parts.includes(part))) ?? usualOrigin;
}

function suitableFaces({ name, age = usualAge }) {
  const origin = originOf(name);
  const his = Object.keys(looks).map(Number).filter(face => looks[face].origins.includes(origin));
  const fitting = his.filter(face => age >= looks[face].ages[0] && age <= looks[face].ages[1]);
  return fitting.length ? fitting : his;
}

// where in a list of faces he starts looking: always the same place for the same man
const firstPick = ({ club, id, name }, count) => Math.floor(R(hashProfileSeed(`${club ?? id}:${name}`))() * count);

// the face to show; someone the career does not keep (a team-mate of the training stage) has a steady one by his name
export function faceOf(player) {
  if (hasFace(player)) return player.face;
  const faces = suitableFaces(player);
  return faces[firstPick(player, faces.length)];
}

function leastWorn(player, worn) {
  const faces = suitableFaces(player), start = firstPick(player, faces.length);
  const inHisOrder = [...faces.slice(start), ...faces.slice(0, start)];
  return inHisOrder.reduce((best, face) => ((worn.get(face) ?? 0) < (worn.get(best) ?? 0) ? face : best));
}

/* Everyone without a face gets one that the fewest of these players wear. `alongside` are the people he is seen next
   to without being one of them, as the transfer list is next to our own squad: their faces are mostly spared. */
export function giveFaces(players, alongside = []) {
  const worn = new Map(), wear = (face, times) => worn.set(face, (worn.get(face) ?? 0) + times);
  for (const player of players) if (hasFace(player)) wear(player.face, 1);
  for (const player of alongside) if (hasFace(player)) wear(player.face, squadWeight);
  // the ones fewest faces suit choose first, so that a club can keep everyone different
  const waiting = players.filter(player => !hasFace(player)).map(player => ({ player, choice: suitableFaces(player).length }));
  for (const { player } of waiting.sort((a, b) => a.choice - b.choice)) {
    player.face = leastWorn(player, worn);
    wear(player.face, 1);
  }
  return players;
}

function giveStartersTheirs(players, starters) {
  for (const player of players) {
    const starter = starters.find(({ id, name }) => id === player.id && name === player.name);
    if (starter && !hasFace(player)) player.face = starter.face;
  }
}

// a wonderkid is on the transfer list and at his club at the same time: one man, one face
function matchWonderkids(market, rivals) {
  for (const offer of market) {
    const himself = offer.squadRef && rivals.find(({ id }) => id === offer.squadRef);
    if (himself && !hasFace(offer)) offer.face = himself.face;
  }
}

/* Faces for a career saved before players had them. The starting squad's players get their own (data/squad.json). */
export function giveCareerFaces({ squad, clubs = {}, market = [], academy = [] }, starters) {
  giveStartersTheirs(squad, starters);
  const ours = giveFaces(squad.filter(wearsShirt)), rivals = Object.values(clubs);
  giveFaces(squad);
  rivals.forEach(club => giveFaces(club));
  matchWonderkids(market, rivals.flat());
  giveFaces(academy, ours);
  giveFaces(market, ours);
}
