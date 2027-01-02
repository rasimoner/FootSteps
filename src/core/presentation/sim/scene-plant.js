import FOOTING from '../../../data/match-sim-footing.json';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { heightOver } from './scene-footing-step.js';

const { pace: settings } = FOOTING;

// A boot that is put down there: how far its sole still is off the grass, and how fast it comes down and goes along.
export function plantAt(actor, side, { toe, facing = actor.heading }) {
  const { sceneBootPace, vel } = actor, clear = clearanceLeft(actor, side, toe), pace = sceneBootPace?.[side];
  return { target: toe.clone().setY(STANDING_TOE + clear), facing, clear, falls: -(pace?.y ?? 0), glides: pace && clear > 0 ? pace.clone().add(vel).setY(0).clampLength(0, settings.fastestGlide) : null };
}

/* A boot that still goes much faster over the grass than one glides would be stopped in a single picture if it were put down.
   Whoever is about to strike has to stand on it all the same. */
export const isTooFast = ({ sceneBootPace, sceneSwings, vel }, side) => !!sceneBootPace && !sceneSwings?.current && Math.hypot(sceneBootPace[side].x + vel.x, sceneBootPace[side].z + vel.z) > settings.fastestLanding;

// One that stood in the last picture stands, and so does the one a strike stands on; one that was in the air is not on the grass
// before it has stopped.
function clearanceLeft(actor, side, toe) {
  const { sceneSoles, sceneBoots, sceneSwings } = actor, support = sceneSwings?.current?.support;
  if (!sceneSoles || support?.side === side && support.lands == null && support.weight === 1) return 0;
  const standing = heightOver(actor, side, { boot: sceneSoles[side], clear: 0 });
  return sceneBoots[side].y - standing < settings.standsWithin ? 0 : Math.max(settings.glideHeight, toe.y - standing);
}

/* In the next picture it goes on as fast as it was coming, gathers speed if it hung over the grass, and slows down before its
   sole is on it. It is brought to a stop over the grass, and not by it. */
export function comeDown(plant, seconds) {
  if (plant.glides) glide(plant, seconds);
  const { clear, falls } = plant, lowest = plant.glides ? Math.min(clear, settings.glideHeight) : 0;
  const gathers = Math.max(falls, Math.min(settings.easyFall, falls + settings.hardestFall * seconds)), lands = Math.sqrt(settings.touchdownSpeed ** 2 + 2 * settings.hardestSwing * (clear - lowest));
  const pace = Math.min(Math.max(0, gathers), lands), left = Math.max(lowest, clear - pace * seconds);
  Object.assign(plant, { clear: left, falls: pace });
  plant.target.y = STANDING_TOE + left;
}

function glide(plant, seconds) {
  const { glides, target } = plant, left = Math.max(0, glides.length() - settings.hardestGlide * seconds);
  target.addScaledVector(glides.setLength(left), seconds);
  if (left ** 2 <= 2 * settings.hardestGlide * settings.glideEnds) plant.glides = null;
}
