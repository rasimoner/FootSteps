/* What the player editor is setting, kept apart from the career until it is saved. Every change gives a new draft.
   Pure: the player is passed in. */
import PLAYER_BODIES from '../../../data/player-bodies.json';
import PLAYER_EDITOR from '../../../data/player-editor.json';
import { abilitiesOf, reshaped, withAttribute, withOverall, withPotential } from '../../../core/players/player-abilities.js';
import { facePart, isFacePart, withFacePart } from '../../../core/players/face-edit.js';
import { identityOf } from '../../../core/players/player-identity.js';
import { profilePositionGroup } from '../../../core/players/player-profiles.js';

const { limits, nameLength } = PLAYER_EDITOR;
export const RANGES = { age: limits.age, overall: limits.overall, potential: limits.overall, ...PLAYER_BODIES.limits };
const WHOLE = [0, 100];
export const rangeOf = field => RANGES[field] ?? (isFacePart(field) ? WHOLE : limits.attribute);

/* Letters of any alphabet, digits and what stands between them in a name. A career whose names hold anything else
   could not be loaded from its backup (core/save.js validateCareerImport). */
const NOT_IN_A_NAME = /[^\p{L}\p{M}\p{N} .'’-]/gu;
export const cleanName = text => text.replace(NOT_IN_A_NAME, '').replace(/\s+/g, ' ').trim().slice(0, nameLength).trim();

// `place` is where he is (career.js), `number` the shirt he wears there
export function draftOf(player, { place, number }) {
  const [pos, second = ''] = (player.pos ?? player.position).split('/');
  return { id: player.id, place, number, name: player.name, age: player.age, pos, second, ...identityOf(player),
    abilities: abilitiesOf(player), profile: player.profile };
}

export const positionText = ({ pos, second }) => [pos, second].filter(Boolean).join('/');

// a number box that was emptied or holds no number leaves things as they are
function numberFor(field, value, now) {
  const [lowest, highest] = rangeOf(field), number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? Math.max(lowest, Math.min(highest, number)) : now;
}

const shaped = (draft, abilities) => ({ abilities: reshaped(abilities, draft) });

function movedTo(draft, pos) {
  const moved = { pos, second: draft.second === pos ? '' : draft.second };
  const sameTrade = profilePositionGroup(pos) === profilePositionGroup(draft.pos);
  return sameTrade ? moved : { ...moved, ...shaped({ ...draft, ...moved }, draft.abilities) };
}

const CHANGES = {
  name: (_draft, value) => ({ name: cleanName(value) }),
  place: (_draft, value) => ({ place: value }),
  age: (draft, value) => ({ age: numberFor('age', value, draft.age) }),
  number: (_draft, value) => ({ number: Number(value) }),
  pos: movedTo,
  second: (_draft, value) => ({ second: value }),
  face: (_draft, value) => ({ face: value }),
  height: ({ body }, value) => ({ body: { ...body, height: numberFor('height', value, body.height) } }),
  weight: ({ body }, value) => ({ body: { ...body, weight: numberFor('weight', value, body.weight) } }),
  build: ({ body }, value) => ({ body: { ...body, build: value } }),
  type: (draft, value) => shaped(draft, { ...draft.abilities, type: value }),
  overall: ({ abilities }, value) => ({ abilities: withOverall(abilities, numberFor('overall', value, abilities.overall)) }),
  potential: ({ abilities }, value) => ({ abilities: withPotential(abilities, numberFor('potential', value, abilities.potential)) }),
};

const attributeChange = name => ({ pos, abilities }, value) => ({
  abilities: withAttribute(abilities, { pos, name, value: numberFor(name, value, abilities.attributes[name]) }) });

const faceChange = part => (draft, value) => ({ face: withFacePart(draft, part, value) });

export function changeDraft(draft, field, value) {
  const change = CHANGES[field] ?? (isFacePart(field) ? faceChange : attributeChange)(field);
  return { ...draft, ...change(draft, value) };
}

export function valueIn({ age, face, body, abilities }, field) {
  return isFacePart(field) ? facePart(face, field) : { age, ...body, ...abilities, ...abilities.attributes }[field];
}
