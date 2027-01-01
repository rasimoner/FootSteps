import { directionAcrossThePitch, sideLookedFrom } from './career-screen-direction.js';
import SANTRA_DATA from '../../../data/santra.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { deadZone } = SANTRA_DATA.stick, HELD_COSINE = Math.cos(SIM_VIEW_DATA.farCornerFlight.heldThumbRadians), FROM_HIS_SIDE = ['corner', 'flight'];

/* What the thumb means at a corner of his own. From behind the far flag he looks the other way than the broadcast does, and the thumb means what he sees: in the
   waiting picture and for as long as the ball is in the air. One that is still held when the camera comes round keeps its meaning until it points elsewhere,
   so that his man does not turn back under it. */
export function createCornerThumb() {
  let side = -1, isOnHisSide = false, held = null;
  return {
    draw(camera, restartView) {
      isOnHisSide = FROM_HIS_SIDE.includes(restartView);
      if (isOnHisSide) side = sideLookedFrom(camera);
    },
    clear() { [side, isOnHisSide, held] = [-1, false, null]; },
    /* `aimed` is the same input with what the thumb points at in the picture, if there is a thumb. Null where it means what it does in every other picture. */
    read(input, aimed) {
      if (!isOnHisSide && !isStillHeld(held, input)) { held = null; return null; }
      if (isOnHisSide) held = side > 0 ? { x: input.x, y: input.y } : null;
      const across = way => directionAcrossThePitch(way, side), { preparing } = input;
      return across(aimed ?? (preparing ? { ...input, preparing: across(preparing) } : input));
    },
  };
}

function isStillHeld(held, { x, y }) {
  if (!held || Math.hypot(x, y) <= deadZone) return false;
  return (x * held.x + y * held.y) / (Math.hypot(x, y) * Math.hypot(held.x, held.y)) > HELD_COSINE;
}
