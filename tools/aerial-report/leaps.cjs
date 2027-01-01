/* What comes of every ball that somebody has left the ground for to head it: one of those who are up for it touches it, somebody else has had it before it was
   with them, the referee has blown, or it goes by them and nobody has touched it. */
const TOUCHES = ['aerialContact', 'firstTouch', 'keeperClaim', 'keeperPunch', 'save', 'block'], WHISTLES = ['foul', 'offside', 'ballOut', 'goal', 'end', 'half'];
const SAME_BALL_SECONDS = 0.6, LATE_SECONDS = 0.15, HAIR = 0.02;

// `seen` is how many of the match's events are older than what is watched.
function leapWatcher(seen = 0) {
  const balls = [], known = new Map();
  let current = null;
  const close = outcome => { current.outcome = outcome; current = null; };
  const goUp = ({ id, teamId, duel: { leap } }) => {
    if (current && leap.contactAt - current.first > SAME_BALL_SECONDS) close('nobody');
    if (!current) balls.push(current = { men: [], teams: [], first: leap.contactAt, last: leap.contactAt, outcome: null });
    Object.assign(current, { men: [...current.men, id], teams: [...new Set([...current.teams, teamId])], first: Math.min(current.first, leap.contactAt), last: Math.max(current.last, leap.contactAt) });
  };
  return { balls, watch(simulation) {
    const { events, teams, time } = simulation;
    for (const player of teams.flatMap(({ players }) => players)) if (hasJustLeft(player, { known, time })) goUp(player);
    for (; seen < events.length; seen++) { const outcome = current && outcomeOf(events[seen], current); if (outcome) close(outcome); }
    if (current && time > current.last + LATE_SECONDS) close('nobody');
  } };
}

// An acrobatic strike is no header, and one leap counts once.
function hasJustLeft({ id, duel: { leap } }, { known, time }) {
  if (!leap || leap.kind || leap.lift === 0 || time < leap.takeoffAt || known.get(id) === leap.contactAt) return false;
  known.set(id, leap.contactAt);
  return true;
}

function outcomeOf({ type, time, fromId, toId }, { men, first }) {
  if (WHISTLES.includes(type)) return 'whistle';
  if (!TOUCHES.includes(type)) return null;
  if (men.includes(type === 'firstTouch' ? toId : fromId)) return 'them';
  return time < first - HAIR ? 'before' : 'nobody';
}

module.exports = { leapWatcher };
