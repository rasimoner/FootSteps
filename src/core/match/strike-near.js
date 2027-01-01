import SIM_VIEW_DATA from '../../data/match-sim-view.json';

const { afterStrikeSeconds } = SIM_VIEW_DATA.calls;

/* Whether the ball is being struck or headed just now: somebody swings his leg at it, is in the air for it or has met it a moment ago. */
export function isStrikeNear({ ball, teams, events, time }) {
  if (ball.strike || teams.some(({ players }) => players.some(({ duel }) => duel.leap))) return true;
  const last = events.findLast(({ type, strike }) => strike || type === 'aerialContact');
  return !!last && time - last.time <= afterStrikeSeconds;
}
