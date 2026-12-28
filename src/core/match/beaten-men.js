/* How many opponents his team has dribbled past since the ball was won or the play began again. The same man counts once. */
export function menBeatenInARow({ events, match }, team) {
  const since = Math.max(team.ownershipChangedTick, match.phaseSinceTick), own = new Set(team.players.map(({ id }) => id)), beaten = new Set();
  for (let index = events.length - 1; index >= 0 && events[index].tick >= since; index--) {
    const { type, fromId, toId } = events[index];
    if (type === 'beat' && own.has(fromId)) beaten.add(toId);
  }
  return beaten.size;
}
