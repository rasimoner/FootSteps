import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';

export function hasDirectFreeKickView(restart, direction) {
  if (restart?.kind !== 'freeKick' || restart.indirect || !restart.position || !direction) return false;
  const { length, goalWidth } = MATCH_SIM_DATA.pitch;
  const { x, y } = restart.position;
  const goalDepth = length / 2 - direction * x;
  const distance = Math.hypot(goalDepth, y);
  const halfGoal = goalWidth / 2;
  const opening = Math.atan2(halfGoal - y, goalDepth) - Math.atan2(-halfGoal - y, goalDepth);
  const { minimumDistance, maximumDistance, minimumGoalAngle } = RESTART_DATA.freeKick;
  return goalDepth > 0 && distance >= minimumDistance && distance <= maximumDistance && opening >= minimumGoalAngle;
}
