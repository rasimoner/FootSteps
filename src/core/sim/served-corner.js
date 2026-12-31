import AERIAL from '../../data/aerial-play.json';
import { crossSpot, shortCornerPlace } from './cross-spots.js';

const { shownDegrees, cornerPower, pressed } = AERIAL.cross, SHORT = 'short', USUAL = 'centre';

/* Where the player's thumb shows his corner to go: along the goal line it is the near post, away from him the far one, back from the goal the middle and
   towards himself the man who has come short. With no thumb on the stick it is for the middle. */
export function shownCorner({ position }, { direction }, { x, y, strength }) {
  if (!strength) return USUAL;
  const degrees = Math.atan2(-Math.sign(position.y) * y, direction * x) * 180 / Math.PI;
  return Object.keys(shownDegrees).find(name => degrees >= shownDegrees[name].from && degrees < shownDegrees[name].to) ?? SHORT;
}

export const cornerReceiver = ({ delivery }, name) => (name === SHORT ? delivery?.shortId : delivery?.runs?.[name]) ?? null;

export const cornerPlace = (name, way) => name === SHORT ? shortCornerPlace(way) : crossSpot(name, way);

/* The runs stay as they are, whichever of them it is for. */
export function serveCorner(restart, { name, direction }) {
  const { delivery } = restart, receiverId = cornerReceiver(restart, name);
  if (receiverId == null) return;
  const target = cornerPlace(name, { direction, side: delivery.side });
  Object.assign(restart, { receiverId, delivery: { ...delivery, kind: name === SHORT ? 'short' : 'cross', served: name, receiverId, target } });
}

// One that the player presses longer for comes harder.
export const cornerPowerOf = ({ input }) => input ? pressed.least + (pressed.most - pressed.least) * (input.power ?? 0) : cornerPower;
