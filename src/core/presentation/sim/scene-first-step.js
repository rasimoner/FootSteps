import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { footClearance } from '../match3d/newview/actions.js';
import { sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { drawnToe, placeBoot, toeFromBody, worldFromBody } from './scene-boot.js';

const { firstStep: settings } = STRIKE_VIEW;

/* The boot that has struck runs on: it passes clear of the grass, and when the run puts it down it comes down where the
   strike has left it, as far as he can stand on it there, and stays like in every other step. It is not drawn back
   along the grass to where the run would have had it. */
export function takeFirstStep(runtime, actor, { swing, seen }) {
  const side = swing.strike.foot, plant = actor.scenePlants?.[side];
  if (!plant || plant.releasing) return passOverGrass(runtime, actor, { side, height: settings.clearMetres * Math.min(1, swing.weight / settings.lowestShare) });
  swing.landing = seen?.landing ?? beginLanding(actor, { side, plant, seen });
  const { from, since } = swing.landing, share = Math.min(1, (swing.time - since) / settings.landSeconds);
  placeBoot(runtime, actor, { side, target: from.clone().lerp(plant.target.clone().setY(STANDING_TOE), share), turn: share, weight: 1 });
}

function beginLanding(actor, { side, plant, seen }) {
  const drawn = drawnToe(actor, seen, side), spot = drawn.clone().setZ(Math.min(drawn.z, settings.aheadMetres * sizeOf(actor)));
  // The run has its own foot somewhere else; that is no reason to let go of this one.
  plant.outOfStrike = true;
  plant.target.copy(worldFromBody(actor, spot)).setY(STANDING_TOE);
  return { from: worldFromBody(actor, drawn), since: seen?.time ?? 0 };
}

function passOverGrass(runtime, actor, { side, height }) {
  const missing = height - footClearance(actor.bones, [side]), toe = toeFromBody(actor, side);
  if (missing > 0) placeBoot(runtime, actor, { side, target: worldFromBody(actor, toe.setY(toe.y + missing)), turn: 0, weight: 1 });
}
