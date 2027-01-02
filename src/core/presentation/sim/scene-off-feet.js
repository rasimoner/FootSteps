import CELEBRATION_ACTIONS from '../../../assets/models/goal-celebration-poses.json';
import FOOTING from '../../../data/match-sim-footing.json';

// Lying, falling, diving, a jump in the wall and the tricks in the air have their own way with his feet: he is not standing or running on them.
export function isOffHisFeet(actor) {
  return isInTheAir(actor) || FOOTING.footing.offFeet.includes(actor.motion?.name ?? actor.act?.name);
}

const isInTheAir = actor => !!(actor.sceneBicycle || actor.sceneAcrobatics || actor.sceneDiving || actor.sceneWallLift || actor.sceneLeap?.isInAir) || jumpsForJoy(actor);

// From the moment his legs leave the run for it.
function jumpsForJoy({ act, scenePoseTime }) {
  const { jumps, legs } = CELEBRATION_ACTIONS[act?.name] ?? {};
  return !!jumps && scenePoseTime - act.t0 > legs[0];
}
