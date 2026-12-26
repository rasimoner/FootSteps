import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const { turnedAway, turnedAwayInTrick } = SIM_VIEW_DATA.carrierBody;

/* Which way the body of a man looks who turns with the ball, or by hand. At a run he looks about the way he goes; the
   slower he gets, the further his body has come round already to where he is about to go. A trick turns him in its own
   way. */
export function bodyHeading({ facing, velocity: { x, z }, inTrick = false }) {
  const travel = Math.atan2(x, z), most = valueAt(inTrick ? turnedAwayInTrick : turnedAway, Math.hypot(x, z));
  return travel + Math.max(-most, Math.min(most, wrap(facing - travel)));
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
