/* Who plays for a league club when someone joins it, leaves it or changes position. The first eleven places of a squad
   are its line-up, each with its own role (OPPONENT_ROLES); the rest is its bench. Pure: the squad is passed in. */
import { OPPONENT_ROLES } from './rivals.js';

const LINE_UP = 11;
// a man in his own position is worth more than any other in it
const OUT_OF_POSITION = 100;

const worth = (player, role) => player.overall - (player.position === role ? 0 : OUT_OF_POSITION);

function swap(squad, one, other) { [squad[one], squad[other]] = [squad[other], squad[one]]; }

function bestOnBench(squad, role) {
  const bench = squad.slice(LINE_UP);
  return bench.length ? bench.reduce((best, player) => (worth(player, role) > worth(best, role) ? player : best)) : null;
}

function weakestStarter(squad, role) {
  const starters = squad.slice(0, LINE_UP).filter((player, place) => OPPONENT_ROLES[place] === role);
  return starters.length ? starters.reduce((weakest, player) => (worth(player, role) < worth(weakest, role) ? player : weakest)) : null;
}

function makeWay(squad, starter) {
  const place = squad.indexOf(starter), role = OPPONENT_ROLES[place], better = bestOnBench(squad, role);
  if (better && worth(better, role) > worth(starter, role)) swap(squad, place, squad.indexOf(better));
}

function claimPlace(squad, reserve) {
  const weakest = weakestStarter(squad, reserve.position);
  if (weakest && worth(reserve, reserve.position) > worth(weakest, reserve.position)) swap(squad, squad.indexOf(weakest), squad.indexOf(reserve));
}

// after his position or his level changed: he keeps, loses or wins a place in the line-up
export function settleInSquad(squad, player) {
  if (squad.indexOf(player) < LINE_UP) makeWay(squad, player);
  if (squad.indexOf(player) >= LINE_UP) claimPlace(squad, player);
}

export function joinSquad(squad, player) {
  squad.push(player);
  settleInSquad(squad, player);
}

export function leaveSquad(squad, player) {
  const place = squad.indexOf(player);
  if (place < LINE_UP) {
    const next = bestOnBench(squad, OPPONENT_ROLES[place]);
    if (next) swap(squad, place, squad.indexOf(next));
  }
  squad.splice(squad.indexOf(player), 1);
}
