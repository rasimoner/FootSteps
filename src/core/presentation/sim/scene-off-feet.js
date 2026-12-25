import FOOTING from '../../../data/match-sim-footing.json';

// Lying, falling, diving and the tricks in the air have their own way with his feet: he is not standing or running on them.
export function isOffHisFeet(actor) {
  return !!(actor.sceneBicycle || actor.sceneDiving) || FOOTING.footing.offFeet.includes(actor.motion?.name ?? actor.act?.name);
}
