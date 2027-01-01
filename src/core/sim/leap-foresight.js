import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue } from './geometry.js';
import { headHeightAt, isAsHighAs, shareOfReach, standOf, stepsTo } from './leap.js';
import { limitTurnAtBoundary } from './pitch-movement.js';

const { sureShare } = AERIAL.leap, { stepSeconds: STEP } = MATCH_SIM_DATA.clock, { atan2, sin, cos, min } = Math;

/* Where a man who is up for a ball, or goes up for it `now`, will be by then, and which way he will look: on the grass he still corrects his steps to `stand`,
   and from the moment he leaves it nothing does. */
export function foreseeLeaper(player, { now, stand = standOf(player.duel.leap) }) {
  const { contactAt, takeoffAt, face } = player.duel.leap, seen = { ...player, position: { ...player.position } };
  for (let time = now; time < contactAt; time += STEP) {
    const seconds = min(STEP, contactAt - time);
    if (time < takeoffAt) seen.velocity = stepsTo(seen, stand, contactAt - time);
    seen.velocity = limitTurnAtBoundary(seen, seen.velocity);
    seen.heading = turnedTo(seen, face, seconds);
    seen.position = { x: seen.position.x + seen.velocity.x * seconds, y: seen.position.y + seen.velocity.y * seconds };
  }
  return seen;
}

function turnedTo({ heading, position, limits }, face, seconds) {
  const wanted = atan2(face.y - position.y, face.x - position.x) - heading, most = limits.turnRate * seconds;
  return heading + clampSimValue(atan2(sin(wanted), cos(wanted)), -most, most);
}

/* Whether his forehead will be at the ball if nobody gets in his way. Before he goes up he wants to be sure of it, with something in hand for whoever leans
   on him up there; `share` is how much of his reach it may take. */
export function willHeadIt(player, { now, stand, share = sureShare }) {
  const { place, height, contactAt } = player.duel.leap, seen = foreseeLeaper(player, { now, stand });
  return shareOfReach(seen, seen.position, place) <= share && isAsHighAs(headHeightAt(player, contactAt), height);
}
