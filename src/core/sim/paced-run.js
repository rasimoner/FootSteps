import MATCH_SIM_DATA from '../../data/match-sim.json';

const { arrivalRadius } = MATCH_SIM_DATA.movement;

// So far ahead that he runs at that pace towards `place`: he slows down for wherever he is sent.
export function targetAtPace({ position, limits }, place, pace) {
  const way = Math.atan2(place.y - position.y, place.x - position.x), metres = arrivalRadius + pace ** 2 / (2 * limits.acceleration);
  return { x: position.x + Math.cos(way) * metres, y: position.y + Math.sin(way) * metres };
}
