import { refreshBody } from '../match3d/newview/body-matrices.js';

// A pose is tried out on the body that is drawn, to see where it brings his forehead or his boot, and is put back afterwards.
export function rememberBody({ model, bones }) {
  return { turns: Object.entries(bones).map(([name, bone]) => [name, bone.quaternion.clone()]), hips: bones.Hips.position.clone(), place: model.position.clone() };
}

export function putBack(actor, { turns, hips, place }) {
  for (const [name, turn] of turns) actor.bones[name].quaternion.copy(turn);
  actor.bones.Hips.position.copy(hips);
  actor.model.position.copy(place);
  refreshBody(actor);
}
