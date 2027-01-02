import { Vector3 } from 'three';
import GOAL_SHOW from '../../../../data/goal-show.json';
import { createReplay } from '../../match3d/newview/replay.js';
import { searchShotPlace, shotCameraAt } from './goal-replay-cameras.js';
import { planGoalShots } from './goal-replay-shots.js';

const { kick } = GOAL_SHOW.replay;

/* A goal shown again in three shots. Nothing of it touches the match: the kept pictures are laid over the men and the ball, and at the end
   they stand again where they stood. */
export function createGoalReplay(stage, film) { return new GoalReplay(stage, film); }

class GoalReplay {
  constructor(stage, film) { Object.assign(this, { stage, film, stood: createReplay({ frames: 1, minDt: 0 }), shots: [], searches: [], isOn: false }); }

  // Done while the scorer still celebrates: the places for the cameras take a moment to find.
  prepare(story, { ours, net, cast }) {
    const shots = planGoalShots(story, { ours, netAt: net.time, film: this.film });
    Object.assign(this, { shots, net, cast, searches: shots.map(shot => searchShotPlace(shot, story.kind, cast)) });
  }

  searchOn() { this.searches.find(({ waiting }) => waiting.length)?.searchOn(); }

  start() {
    this.stood.clear();
    this.stood.record(this.source, this.stage.ball, true);
    Object.assign(this, { isOn: true, order: 0, time: this.shots[0].from });
  }

  get source() {
    const { runtime, ball } = this.stage;
    return { S: runtime.S, players: runtime.players, ball: { p: ball.position } };
  }

  get shot() { return this.shots[this.order]; }

  get isOver() { return this.order === this.shots.length; }

  get seconds() { return this.shots.reduce((sum, { seconds }) => sum + seconds, 0); }

  // On to the next shot with a hard cut, at the moment that one begins with.
  advance(seconds) {
    this.time += seconds * this.shot.rateAt(this.time);
    if (this.time < this.shot.to) return;
    this.order++;
    if (!this.isOver) this.time = this.shot.from;
  }

  // Lays the picture of its moment over the pitch and says where it is seen from.
  pose() {
    const { shot, time, cast, stage: { runtime, ball, shadow } } = this;
    shot.reel.apply(runtime, ball, time);
    for (const player of runtime.players) player.syncBody?.(player);
    shadow.position.x = ball.position.x;
    shadow.position.z = ball.position.z;
    return this.kicked(shotCameraAt(this.searches[this.order].place, { shot, cast, time }));
  }

  // The ball that hits the net gives the camera right behind it a little kick.
  kicked(view) {
    const since = this.time - this.net.time;
    if (this.shot.name !== 'net' || since < 0) return view;
    const swing = kick.metresPerPace * Math.min(kick.fastest, this.net.pace) * Math.exp(-since / kick.fadesSeconds) * Math.sin(since * kick.swingsPerSecond * 2 * Math.PI);
    return { ...view, position: view.position.clone().add(new Vector3(0, swing, swing * kick.acrossShare)) };
  }

  stop() {
    if (!this.isOn) return;
    this.isOn = false;
    this.stood.apply(this.stage.runtime, this.stage.ball, this.stage.runtime.S.t);
    for (const player of this.stage.runtime.players) player.syncBody?.(player);
  }
}
