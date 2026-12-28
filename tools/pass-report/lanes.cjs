/* How the men stand at the moment of the press: the same for every version that passes from it. */
const metres = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);

// Within this of the line nobody stands in an open lane, and nobody marks its end this closely.
const OPEN_METRES = 2;

function metresFromLine(point, from, to) {
  const length = metres(from, to), along = ((point.x - from.x) * (to.x - from.x) + (point.y - from.y) * (to.y - from.y)) / length;
  const nearest = Math.max(0, Math.min(length, along)) / length;
  return metres(point, { x: from.x + (to.x - from.x) * nearest, y: from.y + (to.y - from.y) * nearest });
}

function describeLane(simulation, carrier, mate) {
  const opponents = simulation.teams.find(({ id }) => id !== carrier.teamId).players.filter(({ sentOff }) => !sentOff).map(({ position }) => position);
  const from = carrier.position, to = mate.position, nearest = measure => Math.min(...opponents.map(measure));
  const beside = nearest(point => metresFromLine(point, from, to));
  return { metres: metres(from, to), pressedMetres: nearest(point => metres(point, from)), markedMetres: nearest(point => metres(point, to)), besideMetres: beside, isOpen: beside > OPEN_METRES };
}

module.exports = { describeLane, metres };
