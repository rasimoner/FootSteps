import MATCH_SIM_DATA from '../../data/match-sim.json';

const HALF = MATCH_SIM_DATA.pitch.length / 2;

// How far a place is from the goal line a team defends, and the place that far from it.
export const metresFromOwnGoal = (point, { direction }) => HALF + point.x * direction;
export const placeFromOwnGoal = (metres, y, { direction }) => ({ x: (metres - HALF) * direction, y });
export const ownGoal = ({ direction }) => ({ x: -HALF * direction, y: 0 });

// The place so many metres from `from` on the way to the middle of a team's own goal.
export function goalSideOf(from, metres, team) {
  const goal = ownGoal(team), away = Math.hypot(goal.x - from.x, goal.y - from.y) || 1, share = Math.min(1, metres / away);
  return { x: from.x + (goal.x - from.x) * share, y: from.y + (goal.y - from.y) * share };
}
