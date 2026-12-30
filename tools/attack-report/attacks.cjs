const { metres, placeAt } = require('../defence-report/moments.cjs');

const ENDS = { shot: 'shot', tackle: 'tackle', foul: 'foul', offside: 'offside', ballOut: 'out', interception: 'pass cut out', keeperSmother: 'keeper' };

/* Every spell in which one team has the ball, until the other one has it or the match stops: how near to the goal it gets, on the
   ground or through the air, how many passes find a man, and what it ends with. */
function attackWatcher() {
  const attacks = [];
  let open = null;
  const close = events => { if (open) attacks.push(finish(open, events)); open = null; };
  return { attacks, close, watch(simulation) {
    const { ball, teams, events, match } = simulation;
    if (match.phase !== 'playing') return;
    if (ball.restart) { close(events); return; }
    if (open?.teamId !== ball.teamId) { close(events); open = begin(teams, ball, events.length); }
    open.nearest = Math.min(open.nearest, metres(ball.position, open.goal));
  } };
}

function begin(teams, { teamId }, fromIndex) {
  const ours = teams.find(({ id }) => id === teamId), rival = teams.find(({ id }) => id !== teamId);
  return { teamId, goal: placeAt(0, 0, rival), ours: new Set(ours.players.map(({ id }) => id)), fromIndex, nearest: Infinity };
}

// What took the ball away in the end: a tackle that got it, and not one that was ridden.
function finish({ teamId, ours, fromIndex, nearest }, events) {
  const spell = events.slice(fromIndex), endsIt = ({ type, success, fromId }) => (type === 'tackle' ? success && !ours.has(fromId) : type in ENDS);
  const hasShot = spell.some(event => event.type === 'shot' && event.teamId === teamId);
  return { nearest, passes: spell.filter(event => event.type === 'pass' && event.success && event.teamId === teamId).length,
    end: hasShot ? 'shot' : ENDS[spell.findLast(endsIt)?.type] ?? 'loose ball' };
}

module.exports = { attackWatcher };
