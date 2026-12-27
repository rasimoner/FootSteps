import SANTRA_DATA from '../../data/santra.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { clampSimValue } from './geometry.js';

const { goalWidth, length, width } = MATCH_SIM_DATA.pitch, { deadZone } = SANTRA_DATA.stick, { clearanceAidDegrees, minimumDepth } = SANTRA_DATA.playerShot;
const RADIANS = Math.PI / 180, RIGHT_ANGLE = Math.PI / 2;

export const isStickHeld = ({ x = 0, y = 0 }) => Math.hypot(x, y) >= deadZone;

/* Where on the goal line the player's stick sends his shot: the spot it points at as seen from the ball. A thumb is not that exact, so
   beside the goal it means the nearer corner, and no spot is closer to a post than `corner`, as far out as he can be trusted. A stick held
   away from the goal does not choose: null. */
export function aimedLateral(ball, { stick: { x = 0, y = 0 }, direction, corner }) {
  const depth = Math.max(minimumDepth, length / 2 - ball.x * direction), pointed = Math.atan2(y, x * direction);
  const [left, right] = [-1, 1].map(side => Math.atan2(side * goalWidth / 2 - ball.y, depth));
  const nearest = clampSimValue(pointed, left, right), astray = Math.abs(pointed - nearest);
  if (astray > clearanceAidDegrees * RADIANS && isOutOfRange(ball, depth)) return clearedTo(ball, { depth, pointed });
  return astray > RIGHT_ANGLE ? null : clampSimValue(ball.y + depth * Math.tan(nearest), -corner, corner);
}

const isOutOfRange = ({ y }, depth) => Math.hypot(depth, y) > MATCH_SIM_DATA.shooting.maximumDistance;

// Too far out for a shot he kicks it clear, the way he points and no further than the corner flag.
function clearedTo({ y }, { depth, pointed }) {
  if (Math.abs(pointed) >= RIGHT_ANGLE) return Math.sign(pointed) * width / 2;
  return clampSimValue(y + depth * Math.tan(pointed), -width / 2, width / 2);
}
