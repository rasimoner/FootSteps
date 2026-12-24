/* A player's abilities as numbers someone may set. His overall is carried by the attributes his position is judged by:
   raise one of them and it follows, move the overall and every attribute goes with it. What is set is kept in his
   profile as a fixed offset (profile.adj), so he grows, ages and trains from there like anyone else. Pure. */
import PLAYER_EDITOR from '../../data/player-editor.json';
import { KEEPER_ATTRS, POSITION_KEYS, POSITION_TYPES, PROFILE_ATTRS, playerProfile, profilePositionGroup, refreshPlayerProfile } from './player-profiles.js';

const { overall: overallRange, attribute: attributeRange } = PLAYER_EDITOR.limits;

const within = (value, [lowest, highest]) => Math.max(lowest, Math.min(highest, value));
const isKeeper = pos => profilePositionGroup(pos) === 'GK';
const placeOf = ({ pos, position }) => pos ?? position;

export const attributesOf = pos => (isKeeper(pos) ? [...KEEPER_ATTRS, ...PROFILE_ATTRS] : PROFILE_ATTRS);
const judgedBy = pos => (isKeeper(pos) ? KEEPER_ATTRS : POSITION_KEYS[profilePositionGroup(pos)]);
export const typesFor = pos => POSITION_TYPES[profilePositionGroup(pos)].map(([type]) => type);

const shifted = (attributes, by) => Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, within(value + by, attributeRange)]));

/* `exact` is the overall before rounding, so that small steps add up. `set` is where the attributes were last set by
   hand: the overall moves them from there, which is why an attribute that met its limit finds its way back. */
const settled = ({ type, potential, exact, attributes }) => {
  const overall = within(Math.round(exact), overallRange);
  return { type, exact, overall, potential: Math.max(potential, overall), attributes, set: { overall: exact, attributes } };
};

export function abilitiesOf(player) {
  const attributes = Object.fromEntries(attributesOf(placeOf(player)).map(name => [name, player.gk?.[name] ?? player[name]]));
  return settled({ type: player.profile.type, potential: player.potential, exact: player.overall, attributes });
}

export function withAttribute(abilities, { pos, name, value }) {
  const attributes = { ...abilities.attributes, [name]: within(value, attributeRange) }, keys = judgedBy(pos);
  const share = keys.includes(name) ? (attributes[name] - abilities.attributes[name]) / keys.length : 0;
  return settled({ ...abilities, attributes, exact: within(abilities.exact + share, overallRange) });
}

export function withOverall(abilities, value) {
  const overall = within(value, overallRange), { set } = abilities;
  return { ...abilities, overall, exact: overall, set, potential: Math.max(abilities.potential, overall),
    attributes: shifted(set.attributes, Math.round(overall - set.overall)) };
}

export const withPotential = (abilities, value) => ({ ...abilities, potential: within(value, [abilities.overall, overallRange[1]]) });

function generated({ type, overall }, player) {
  const { attrs, gk } = playerProfile({ ...player.profile, pos: placeOf(player), age: player.age, type, overall });
  return { ...gk, ...attrs };
}

// the attributes of a man of this position and playing type, at the overall he has
export function reshaped(abilities, player) {
  const suitable = typesFor(placeOf(player)), type = suitable.includes(abilities.type) ? abilities.type : suitable[0];
  return settled({ ...abilities, type, exact: abilities.overall, attributes: generated({ ...abilities, type }, player) });
}

export function writeAbilities(player, { type, overall, potential, attributes }) {
  const { profile } = player, plain = generated({ type, overall }, player);
  Object.assign(player, { overall, potential });
  profile.type = type;
  const offset = ([name, value]) => [name, value - plain[name] - Math.round(profile.trained?.[name] ?? 0)];
  profile.adj = Object.fromEntries(Object.entries(attributes).map(offset).filter(([, points]) => points));
  return refreshPlayerProfile(player);
}
