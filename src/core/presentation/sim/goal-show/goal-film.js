import GOAL_SHOW from '../../../../data/goal-show.json';
import { createReplay } from '../../match3d/newview/replay.js';
import { lastCompletedPass } from '../../../match/goal-story.js';

const { film: tune } = GOAL_SHOW;

/* What a goal is shown again from: the pictures of the last seconds, which the replays keep anyway, and a short strip of the last pass that
   has found its man. That pass is often too long ago for the first: as soon as it has arrived, its pictures are put aside. */
export function createGoalFilm(ring) { return new GoalFilm(ring); }

class GoalFilm {
  constructor(ring) { Object.assign(this, { ring, strip: createReplay({ frames: tune.stripFrames, minDt: tune.stripSeconds }), keptPass: null, lastPass: null, logged: 0 }); }

  // Called with every picture of the match, once the ring has it.
  watch(events, time) {
    const pass = this.latestPass(events);
    if (!pass || pass.time === this.keptPass?.time || time < pass.time + tune.afterPassSeconds) return;
    this.keptPass = pass;
    this.strip.copyFrom(this.ring, [pass.time - tune.beforePassSeconds, pass.time + tune.afterPassSeconds]);
  }

  // A pass is known to have arrived when something new is in the log.
  latestPass(events) {
    if (events.length !== this.logged) Object.assign(this, { logged: events.length, lastPass: lastCompletedPass(events) });
    return this.lastPass;
  }

  // The one of the two that has all of these moments, or null.
  holding([from, to]) { return [this.ring, this.strip].find(reel => { const [first, last] = reel.span(); return reel.count > 1 && first <= from && last >= to; }) ?? null; }

  get firstMoment() { return this.ring.span()[0]; }

  forget() {
    this.strip.clear();
    Object.assign(this, { keptPass: null, lastPass: null, logged: 0 });
  }
}
