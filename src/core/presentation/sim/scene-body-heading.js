import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { turnedAway, turnedAwayInTrick, ballBeside } = SIM_VIEW_DATA.carrierBody;

/* Which way the body of a man looks who turns with the ball, or by hand. At a run he looks about the way he goes; the
   slower he gets, the further his body has come round already to where he is about to go. A trick turns him in its own
   way. */
export function bodyHeading({ facing, velocity: { x, z }, inTrick = false }) {
  const travel = Math.atan2(x, z), most = valueAt(inTrick ? turnedAwayInTrick : turnedAway, Math.hypot(x, z));
  return travel + Math.max(-most, Math.min(most, wrap(facing - travel)));
}

/* A man whose ball lies behind him comes round to it as far as he has to for a foot to get there, however he wants to go;
   once he runs his legs have the say. `bearing` is where the ball is, seen from him. */
export function facingBall(heading, { bearing, speed }) {
  const most = valueAt(ballBeside, speed);
  return bearing + Math.max(-most, Math.min(most, wrap(heading - bearing)));
}

function valueAt(table, speed) {
  const next = table.findIndex(([pace]) => pace >= speed);
  if (next < 1) return table.at(next)[1];
  const [from, before] = table[next - 1], [to, after] = table[next];
  return before + (after - before) * (speed - from) / (to - from);
}

// From one heading towards another the shorter way round, by `most` at the farthest.
export function turnedTowards(heading, wanted, most) {
  const turn = wrap(wanted - heading);
  return Math.abs(turn) <= most ? wanted : heading + Math.sign(turn) * most;
}

export const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
