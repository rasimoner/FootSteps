const OUTCOMES = ['goal', 'save', 'wide', 'post', 'block', 'ballOut'];

/* Every ball that was struck out of the air: with what, what it was meant to be, and what came of a shot. */
function aerialStrikes({ events }) {
  return events.flatMap((event, index) => event.type === 'aerialContact' ? [strikeOf(events, event, index)] : []);
}

function strikeOf(events, { kind, result, manner = null, height }, index) {
  const outcome = result === 'shot' ? events.slice(index + 1).find(({ type }) => OUTCOMES.includes(type))?.type ?? null : null;
  return { kind, result, manner, height, outcome };
}

// Balls that two men went up for, acrobatic strikes that met nothing, and what the referee blew for in the air.
function aerialIncidents({ events }) {
  return { duels: events.filter(({ type }) => type === 'aerialDuel').length, leaps: events.filter(({ type }) => type === 'leap').length,
    misses: events.filter(({ type }) => type === 'aerialMiss').length, fouls: events.filter(({ type, inTheAir }) => type === 'foul' && inTheAir).length };
}

module.exports = { aerialStrikes, aerialIncidents };
