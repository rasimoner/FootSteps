import { menBeatenInARow } from './beaten-men.js';

/* How many passes in a row have come to a team-mate since the ball was won or the play began again. */
export function passesInARow({ events, match }, team) {
  const since = Math.max(team.ownershipChangedTick, match.phaseSinceTick);
  let count = 0;
  for (let index = events.length - 1; index >= 0 && events[index].tick >= since; index--) {
    const { type, teamId, success, actualToId, restartKind } = events[index];
    if (restartKind) break;
    if (type === 'pass' && teamId === team.id && success && actualToId) count++;
  }
  return count;
}

// What the supporters of that team have to cheer about in this attack.
export const attackStreaks = (simulation, team) => ({ passes: passesInARow(simulation, team), beaten: menBeatenInARow(simulation, team) });
