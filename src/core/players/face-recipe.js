/* A face as text: one character per part, in the order of data/face-recipe.json, so that a whole career's faces fit
   in a save. New parts are only ever added at the end; a recipe from before has the first character there. Pure. */
import FACE_RECIPE from '../../data/face-recipe.json';

const { parts, choices, reach } = FACE_RECIPE;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LAST = LETTERS.length - 1, MIDDLE = (LAST - 1) / 2, STEPS = new Map([...LETTERS].map((letter, step) => [letter, step]));

const kinds = {
  signed: { write: value => Math.round(Math.max(-1, Math.min(1, value / reach)) * MIDDLE) + MIDDLE, read: step => (step - MIDDLE) / MIDDLE * reach },
  share: { write: value => Math.round(value * LAST), read: step => step / LAST },
  choice: { write: value => value, read: step => step },
};

const within = step => Math.max(0, Math.min(LAST, step));

function stepOf([name, kind], value) {
  const listed = choices[name];
  return within(listed ? listed.indexOf(value) : kinds[kind].write(value));
}

function valueOf([name, kind], step) {
  const listed = choices[name];
  return listed ? listed[Math.min(step, listed.length - 1)] : kinds[kind].read(step);
}

export const writeRecipe = look => parts.map(part => LETTERS[stepOf(part, look[part[0]])]).join('');

export function readRecipe(text) {
  const look = {};
  parts.forEach((part, place) => { look[part[0]] = valueOf(part, STEPS.get(text[place]) ?? 0); });
  return look;
}
