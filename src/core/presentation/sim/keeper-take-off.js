import { MathUtils, Vector3 } from 'three';
import { placeOf } from '../match3d/newview/body-matrices.js';

/* With his boots on the grass his hips get only as far as his legs let them, however far he means to go. As he leaves it he goes on
   from there, and is where he wants to be when he gets to the ball. */
export function leaveGrass(actor, { hips, isOffFeet }, goes) {
  const { sceneTakeOff: last } = actor;
  if (isOffFeet && last && last.goes < goes) hips.y -= last.short * (1 - MathUtils.smoothstep(goes, last.goes, 1));
}

export function planTakeOff(actor, { hips, isOffFeet }, goes) {
  if (goes >= 1) actor.sceneTakeOff = null;
  else if (!isOffFeet) actor.sceneTakeOff = { goes, short: 0, planned: hips.y };
}

// Once his boots are where they are going to be, it can be seen how far his hips have got.
export function noteTakeOff({ sceneTakeOff, sceneDiving, bones }) {
  if (sceneTakeOff && !sceneDiving) sceneTakeOff.short = sceneTakeOff.planned - placeOf(bones.Hips, new Vector3()).y;
}
