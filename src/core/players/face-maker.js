/* Makes up a face nobody else has: where a name comes from sets how skin, hair and eyes are spread
   (data/face-origins.json), a seed does the rest, and of several candidates he gets the one least like the people he
   is seen with. The same seed always makes the same face. Pure. */
import FACE_ORIGINS from '../../data/face-origins.json';
import FACE_RECIPE from '../../data/face-recipe.json';
import { R } from '../random.js';
import { asBoyAt } from './face-look.js';
import { readRecipe, writeRecipe } from './face-recipe.js';

const { origins, stocks, sliders, farthest, difference } = FACE_ORIGINS, NAMES = Object.keys(sliders), SPREADS = Object.values(sliders);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const middlingMassIndex = 22.9;

function createDice(seed) {
  const random = R(seed);
  return { random,
    // three draws together fall like a bell around zero, about one apart
    bell: () => (random() + random() + random() - 1.5) * 2,
    oneOf(weights) {
      const entries = Object.entries(weights);
      let left = random() * entries.reduce((sum, [, weight]) => sum + weight, 0);
      return entries.find(([, weight]) => (left -= weight) < 0)?.[0] ?? entries.at(-1)[0];
    } };
}

function ancestry({ african, asian }, { bell }) {
  const share = part => (part > 0 ? Math.max(0, part + bell() * FACE_ORIGINS.ancestrySpread) : 0), parts = [african, asian].map(share);
  const rest = Math.max(0, 1 - african - asian + bell() * FACE_ORIGINS.ancestrySpread * Number(african + asian < 1)), all = parts[0] + parts[1] + rest;
  return { african: parts[0] / all, asian: parts[1] / all };
}

function skin({ tone: [palest, darkest] }, { random, bell }) {
  const tone = clamp(palest + (darkest - palest) * random() + bell() * FACE_ORIGINS.toneSpread, 0, 1), { freckled } = FACE_ORIGINS;
  const freckles = random() < freckled.share ? random() : 0;
  return { tone, flush: .15 + .7 * random(), freckles: tone < freckled.palest ? freckles : 0, spots: 1 + Math.floor(random() * 62) };
}

// beards come with the origin; a sparse one leaves more men shaven
function beardsOf({ beard }) {
  const { none, shadow, ...grown } = FACE_ORIGINS.beards;
  return { none: none + Math.max(0, 1 - beard) * 3, shadow, ...Object.fromEntries(Object.entries(grown).map(([name, weight]) => [name, weight * beard])) };
}

function growth(stock, { random, oneOf }) {
  const hair = oneOf(random() < stock.curls ? FACE_ORIGINS.curlyHair : FACE_ORIGINS.straightHair), natural = oneOf(stock.hair);
  const balding = random() < FACE_ORIGINS.balding ? random() : random() * .25;
  return { hair, hairColor: random() < FACE_ORIGINS.platinum ? 'platinum' : natural, hairline: random() * .3, balding, greying: random(),
    beard: oneOf(beardsOf(stock)), beardStrength: .65 + .35 * random(), brows: .4 + .5 * random(), browShape: oneOf(FACE_ORIGINS.browShapes), eyes: oneOf(stock.eyes) };
}

// a heavy man has a fuller face, a muscular one a stronger neck and jaw
function frame(body, { random, bell, oneOf }) {
  const massIndex = body ? body.weight / (body.height / 100) ** 2 : middlingMassIndex;
  return { heaviness: clamp((massIndex - middlingMassIndex) * .09 + bell() * .08 - .03, -.4, .45), muscle: clamp(.35 + bell() * .25, 0, 1),
    form: oneOf(FACE_ORIGINS.forms), formStrength: random() * .5, crooked: bell() * .5 };
}

/* A made-up man: `look` is everything about him but the shape of his face, which is a plain list in the order of
   the sliders, because many are made and compared before one is chosen. */
function madeUp({ origin, age, body, seed }) {
  const dice = createDice(seed), stock = stocks[dice.oneOf(origins[origin])], years = clamp(Math.round(age) - FACE_RECIPE.youngest, 0, 63);
  const shape = SPREADS.map(([usual, spread]) => usual + clamp(dice.bell() * spread, -farthest, farthest));
  return { shape, look: Object.assign(growth(stock, dice), ancestry(stock, dice), skin(stock, dice), frame(body, dice), { looks: years, since: years }) };
}

const finished = ({ shape, look }, age) => writeRecipe(asBoyAt({ ...look, ...Object.fromEntries(NAMES.map((name, at) => [name, shape[at]])) }, age));

export const makeFace = person => finished(madeUp(person), person.age);

const FAMILY = Object.fromEntries(FACE_RECIPE.choices.hair.map(hair => [hair, hair.replace(/Left$|Loose$/, '')]));

// how unlike two men are: what is seen from afar counts more than the shape of a nose
function apart({ shape, look: one }, { shape: beside, look: other }) {
  let square = 0;
  for (let at = 0; at < shape.length; at++) square += (shape[at] - beside[at]) ** 2;
  return difference.tone * Math.abs(one.tone - other.tone) + difference.sliders * Math.sqrt(square / shape.length)
    + difference.hair * Number(FAMILY[one.hair] !== FAMILY[other.hair]) + difference.hairColor * Number(one.hairColor !== other.hairColor)
    + difference.beard * Number(one.beard !== other.beard) + difference.form * Number(one.form !== other.form);
}

// somebody as he is compared: his recipe, read
export function seenAs(recipe) {
  const look = readRecipe(recipe);
  return { look, shape: NAMES.map(name => look[name]) };
}
export const unlikeness = (recipe, other) => apart(seenAs(recipe), seenAs(other));

// `seen` are the people he is seen with (seenAs)
export function makeUnlike(person, seen) {
  let best = null, farthestSoFar = -1;
  for (let turn = 0; turn < FACE_ORIGINS.candidates; turn++) {
    const man = madeUp({ ...person, seed: person.seed + turn * 7919 }), nearest = seen.reduce((least, other) => Math.min(least, apart(man, other)), Infinity);
    if (nearest > farthestSoFar) [best, farthestSoFar] = [man, nearest];
  }
  return finished(best, person.age);
}
