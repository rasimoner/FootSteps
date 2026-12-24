/* A player's body (player.body): his height in centimetres, his weight in kilograms and how he is built. He gets it
   once, when he first appears, and it stays his. data/player-bodies.json says what is usual in each position; his
   playing type leans it one way, and how good he is has no say in it. Pure. */
import PLAYER_BODIES from '../../data/player-bodies.json';
import { R } from '../random.js';
import { clubManBehind, starterBehind } from './career-records.js';
import { PLAYER_TYPES, hashProfileSeed, profilePositionGroup } from './player-profiles.js';

const { limits, furthest, positions, typeHeight, strengthPerStep, builds, youth } = PLAYER_BODIES;

const within = (value, [lowest, highest]) => Math.max(lowest, Math.min(highest, Math.round(value)));

// a draw from a bell curve, no further out than real squads go
function bellCurve(random) {
  const draw = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  return Math.max(-furthest, Math.min(furthest, draw));
}

// what a youngster of this age still has to put on before he is a grown man
function stillToGrow(age = youth.heavyFrom) {
  return { height: Math.max(0, youth.tallFrom - age) * youth.centimetresPerYear,
    weight: Math.round(Math.max(0, youth.heavyFrom - age) * youth.kilosPerYear) };
}

function grownBody({ id, name, pos, position, profile, type = profile?.type }) {
  const usual = positions[profilePositionGroup(pos ?? position)], random = R(hashProfileSeed(`body|${id}|${name}`));
  const height = usual.height + (typeHeight[type] ?? 0) + bellCurve(random) * usual.heightSpread;
  const muscle = bellCurve(random) + (PLAYER_TYPES[type]?.d.strength ?? 0) / strengthPerStep;
  const build = builds.find(({ below = Infinity }) => muscle < below);
  return { height, weight: usual.weight * (height / usual.height) ** 2 + build.weight, build: build.id };
}

// the body to show; someone the career does not keep has a steady one by his name
export function bodyOf(player) {
  if (player.body) return player.body;
  const { height, weight, build } = grownBody(player), left = stillToGrow(player.age);
  return { height: within(height - left.height, limits.height), weight: within(weight - left.weight, limits.weight), build };
}

const giveBodyOf = (himself, player) => { player.body ??= { ...bodyOf(himself) }; };

export function giveBody(player) { giveBodyOf(player, player); }

// called when he has just turned a year older
export function growBody(player) {
  const before = stillToGrow(player.age - 1), left = stillToGrow(player.age), { height, weight, build } = bodyOf(player);
  player.body = { height: height + before.height - left.height, weight: weight + before.weight - left.weight, build };
}

/* Bodies for a career saved before players had them. The starting squad's players get their own (data/squad.json). */
export function giveCareerBodies({ squad, clubs = {}, market = [], academy = [] }, starters) {
  const rivals = Object.values(clubs).flat();
  for (const player of squad) giveBodyOf(starterBehind(player, starters) ?? player, player);
  [...rivals, ...academy].forEach(giveBody);
  for (const offer of market) giveBodyOf(clubManBehind(offer, rivals) || offer, offer);
}

export const buildLabel = build => builds.find(({ id }) => id === build).label;

export function bodyLabel(player) {
  const { height, weight, build } = bodyOf(player);
  return `${(height / 100).toFixed(2).replace('.', ',')} m • ${weight} kg • ${buildLabel(build)}`;
}
