import STRIKE_DATA from '../../data/match-sim-strikes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { effectiveCareerSkill } from './career-attributes.js';

const { contacts, curl } = STRIKE_DATA, FEET = { Right: 1, Left: -1 };

/* Where the boot meets the ball, in metres off the line through its middle: `right` as the man who strikes it sees it, and `above`. The
   inside of the right foot comes round the right of the ball, the outside of it round the left, and the left foot the other way about. A
   strike nobody has prepared is one with the inside of the right foot. */
export function strikeContactOn(kind, { technique, foot = 'Right' } = {}, share = 1) {
  const { across, above } = contacts[kind][technique] ?? contacts[kind].usual;
  return { right: across * FEET[foot] * share, above };
}

// The better his technique, the more he can bend a ball.
export const curlShare = player => curl.least + (1 - curl.least) * effectiveCareerSkill(player, 'technique') / MATCH_SIM_DATA.attributes.maximum;
