import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerSkill } from './career-attributes.js';

const { body, leap, skill } = AERIAL, { attributes: { maximum }, ball: { gravity } } = MATCH_SIM_DATA, CENTIMETRES = 100;

// How high his forehead is when he stands. A match that was saved before heights came into it has men of the usual one.
export const foreheadHeight = ({ height = body.usualCentimetres }) => height / CENTIMETRES * body.foreheadShare;

/* How far he gets off the ground at most: strong legs lift him higher, and so does a run that he turns into a leap off one foot. */
export function highestLeap(player, speed) {
  return leap.standingMetres + leap.strengthMetres * effectiveCareerSkill(player, 'strength') / maximum + leap.runningMetres * Math.min(1, speed / leap.fullRunSpeed);
}

export const highestHead = (player, speed) => foreheadHeight(player) + highestLeap(player, speed);

// From the ground up to there, and as long down again.
export const secondsUpTo = metres => Math.sqrt(2 * metres / gravity);

// How good he is in the air, from 0 to 1: a defender has it from his defending, an attacker from his finishing.
export function aerialSkill(player) {
  const of = name => effectiveCareerSkill(player, name) / maximum;
  return skill.strength * of('strength') + skill.positioning * of('positioning') + skill.pace * of('pace') + skill.best * Math.max(of('finishing'), of('tackling'));
}
