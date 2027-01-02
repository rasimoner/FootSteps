import GOAL_SHOW from '../../../../data/goal-show.json';

const { timing } = GOAL_SHOW;

/* What is on after a goal, by the clock on the wall: first the match goes on as it was, then the scorer is seen close by, the crowd and the
   replay. `ours` is whether the user's team has scored, `isChosen` whether he is asked how his scorer celebrates, and the goal falls in
   `startsIn` seconds. The picture is not cut before the ball has been in the net, which is so after `netSeconds`. */
export function createGoalShowTimeline(goal) { return new GoalShowTimeline(goal); }

const NEXT = { live: 'celebration', celebration: 'crowd', crowd: 'replay', replay: 'over' };

class GoalShowTimeline {
  constructor({ ours, isChosen, startsIn = 0, netSeconds = 0 }) {
    const { actsAtSeconds, actSeconds, crowdSeconds, longestLiveSeconds } = ours ? timing.ours : timing.theirs;
    Object.assign(this, { part: 'live', age: -startsIn, partAge: -startsIn, isChosen: ours && isChosen, hasChosen: false, actSeconds, crowdSeconds });
    this.liveSeconds = Math.max(timing.liveSeconds, Math.min(longestLiveSeconds, netSeconds));
    this.actsAt = this.isChosen ? timing.choiceFromSeconds + timing.choiceSeconds : actsAtSeconds;
  }

  advance(seconds) {
    this.age += seconds;
    this.partAge += seconds;
    if (this.partAge >= this.partSeconds) this.goOn();
  }

  get partSeconds() {
    return { live: this.liveSeconds, celebration: this.cheersUntil - this.liveSeconds, crowd: this.crowdSeconds }[this.part] ?? Infinity;
  }

  // He is to be seen close by for a while, however late the cut has come.
  get cheersUntil() { return Math.max(this.actsAt + this.actSeconds, this.liveSeconds + timing.closeSeconds); }

  goOn() {
    Object.assign(this, { part: NEXT[this.part], partAge: 0 });
    if (this.part === 'crowd' && !this.crowdSeconds) this.goOn();
  }

  get isOver() { return this.part === 'over'; }

  // He has a second or two, and only as long as the scorer has not begun by himself.
  get isChoosing() { return this.isChosen && !this.hasChosen && this.age >= timing.choiceFromSeconds && this.age < this.actsAt && ['live', 'celebration'].includes(this.part); }

  get isActing() { return this.age >= this.actsAt; }

  // What he picks begins at once.
  choose() { Object.assign(this, { hasChosen: true, actsAt: this.age }); }

  /* A press passes what is on: everything up to the replay, then the replay. One in the moment of the goal was still meant for the ball. */
  skip() {
    if (this.age < timing.skipGuardSeconds) return;
    Object.assign(this, { part: this.part === 'replay' ? 'over' : 'replay', partAge: 0 });
  }

  finish() { this.part = 'over'; }
}
