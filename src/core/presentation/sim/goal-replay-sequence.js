import { observedSimulationGoal } from './scene-atmosphere.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

export function createGoalReplaySequence(start) {
  let pending = null, presentedAt = -Infinity;
  function skip() {
    if (!pending) return;
    const goal = pending;
    pending = null;
    if (start(goal)) presentedAt = goal.time;
  }
  return {
    observe(frame, { allowed, recorded }) {
      const goal = allowed && recorded && frame.phase === 'goal' ? observedSimulationGoal(frame) : null;
      pending = goal && goal.time > presentedAt ? goal : null;
      if (pending && frame.physicsTime - pending.time >= SIM_VIEW_DATA.atmosphere.goalCrowdCamera.endSeconds) skip();
    },
    skip,
    consumed: frame => observedSimulationGoal(frame)?.time === presentedAt,
    get canSkip() { return !!pending; },
  };
}
