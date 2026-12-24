/* One part of a face at a time, as the player editor sets it: choices by name, everything else from 0 to 100. Pure. */
import FACE_RECIPE from '../../data/face-recipe.json';
import { faceRecipe, lookOf, wornFace } from './face-look.js';
import { readRecipe, writeRecipe } from './face-recipe.js';

const { reach, youngest, ageing } = FACE_RECIPE, KINDS = new Map(FACE_RECIPE.parts), FULL = 100;

const scales = {
  signed: { shown: value => Math.round((value / reach + 1) / 2 * FULL), stored: shown => (shown / FULL * 2 - 1) * reach },
  share: { shown: value => Math.round(value * FULL), stored: shown => shown / FULL },
  choice: { shown: value => value, stored: value => value },
};

export const isFacePart = name => KINDS.has(name);

export const facePart = (face, name) => scales[KINDS.get(name)].shown(readRecipe(faceRecipe(face))[name]);

// what is chosen for a boy is seen on him, even a beard he would only grow into
function shownAt(look, age) {
  const face = writeRecipe(look);
  if (lookOf(wornFace(face, age)).beard === look.beard) return face;
  return writeRecipe({ ...look, looks: ageing.firstBeards.at(-1).until - youngest, since: age - youngest });
}

export function withFacePart({ face, age }, name, value) {
  const { stored } = scales[KINDS.get(name)];
  return shownAt({ ...readRecipe(faceRecipe(face)), [name]: stored(KINDS.get(name) === 'choice' ? value : Number(value)) }, age);
}
