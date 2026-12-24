/* What a face looks like at an age. A worn face is written "recipe@age"; the number of a ready-made face
   (data/player-faces.json) stands for its recipe, and without an age it is as old as it was made to look. Pure. */
import FACE_RECIPE from '../../data/face-recipe.json';
import PLAYER_FACES from '../../data/player-faces.json';
import { readRecipe } from './face-recipe.js';

const { ageing, choices, youngest } = FACE_RECIPE;
const { folds, balding, greying, youth, catchUpYears, firstBeards, hidesHairline } = ageing;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function ramp(value, { since, until }) {
  const share = clamp((value - since) / (until - since), 0, 1);
  return share * share * (3 - 2 * share);
}

export const faceRecipe = face => PLAYER_FACES.faces[face] ?? face;
export const wornFace = (face, age) => `${faceRecipe(face)}@${age}`;

// A face made older or younger than its owner grows towards his real age over the years, never backwards.
function ageShown({ looks, since }, age) {
  const passed = Math.max(0, age - since);
  return age + (looks - since) * Math.max(0, 1 - passed / catchUpYears);
}

// a boy's beard comes in over a few years
function beardAt(beard, age) {
  const still = firstBeards.find(({ until }) => age < until)?.beard;
  return still && choices.beard.indexOf(beard) > choices.beard.indexOf(still) ? still : beard;
}

// lines come in slowly at first and faster later
function foldsAt(age) {
  const { since, years, faster, youngest: smooth, oldest } = folds;
  return clamp((age - since) / years + Math.max(0, age - faster.since) / faster.years, smooth, oldest);
}

// 1 for a boy, 0 for a man
const boyish = age => 1 - ramp(age, { since: youth.until, until: youth.grown });

/* A recipe holds a face as it was when its owner got it. A boy's grows up from there: `share` is how much of a boy's
   softness it still had (data: ageing.youth). */
const softened = (features, share) => Object.fromEntries(Object.entries(youth.features).map(([name, amount]) => [name, features[name] + amount * share]));
export const asBoyAt = (features, age) => ({ ...features, ...softened(features, boyish(age)) });

export function lookOf(face) {
  const [text, given] = String(face).split('@'), recipe = readRecipe(faceRecipe(text));
  const years = { looks: recipe.looks + youngest, since: recipe.since + youngest };
  const real = given ? Number(given) : years.since, age = ageShown(years, real);
  const bare = recipe.hairline * ageing.hairline + recipe.balding * balding.most * ramp(age, balding);
  return { ...recipe, ...softened(recipe, boyish(real) - boyish(years.since)),
    folds: foldsAt(age), bare: hidesHairline.includes(recipe.hair) ? 0 : clamp(bare, 0, 1),
    grey: recipe.greying * greying.most * ramp(age, greying),
    beard: beardAt(recipe.beard, age) };
}
