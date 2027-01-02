import MATCH_SIM_DATA from '../../../../data/match-sim.json';
import GOAL_SHOW from '../../../../data/goal-show.json';

const { fetch: tune, acts } = GOAL_SHOW, [RUNS_IN, RUNS_BACK] = acts.fetchBall.pace, { length, goalWidth } = MATCH_SIM_DATA.pitch;

/* A scorer whose team is still behind gets the ball out of the net: he runs into the goal through its mouth, picks it up and hurries back
   to the middle with it. `ball` is where it has come to rest. */
export const createBallFetcher = ball => new BallFetcher({ ball, pickedAt: null });

class BallFetcher {
  constructor(state) { Object.assign(this, state); }

  copy() { return new BallFetcher({ ball: this.ball, pickedAt: this.pickedAt }); }

  direct(scorer, time) {
    if (this.pickedAt == null) this.runIn(scorer, time);
    else if (time - this.pickedAt < tune.turnsSeconds) scorer.aim = null;
    else scorer.aim = { x: 0, z: scorer.z, pace: RUNS_BACK };
    if (this.pickedAt != null) scorer.gesture = time - this.pickedAt < tune.risesSeconds ? { action: 'scoopGoalBall', time: this.pickedAt } : { action: 'carryGoalBall', time: this.pickedAt + tune.risesSeconds };
  }

  runIn(scorer, time) {
    const place = this.placeBefore(scorer), isThere = Math.hypot(place.x - scorer.x, place.z - scorer.z) < tune.stoopsWithinMetres + GOAL_SHOW.motion.arrivesWithinMetres;
    scorer.aim = this.comesThroughMouth(scorer) ? { ...place, pace: RUNS_IN } : { ...this.mouth(), pace: RUNS_IN, vx: this.end * RUNS_BACK };
    scorer.faces = this.ball;
    if (isThere && Math.hypot(scorer.vx, scorer.vz) < tune.stoopSpeed) this.pickedAt = time;
  }

  get end() { return Math.sign(this.ball.x); }

  mouth() { return { x: this.end * (length / 2 - 1), z: Math.max(-tune.mouthMetres, Math.min(tune.mouthMetres, this.ball.z)) }; }

  // From straight before the goal he runs to it directly, from the side he has to go round the post.
  comesThroughMouth({ x, z }) { return Math.abs(z) < goalWidth / 2 - GOAL_SHOW.motion.goal.postMetres && (Math.abs(x) > length / 2 - 2 || Math.abs(this.ball.z) < tune.mouthMetres); }

  placeBefore({ x, z }) {
    const acrossX = this.ball.x - x, acrossZ = this.ball.z - z, distance = Math.hypot(acrossX, acrossZ) || 1;
    return { x: this.ball.x - acrossX / distance * tune.standsOffMetres, z: this.ball.z - acrossZ / distance * tune.standsOffMetres };
  }

  // How far his hands have got to the ball, and the ball to his chest.
  grip(time, { id }) {
    if (this.pickedAt == null) return null;
    const since = time - this.pickedAt;
    return { id, reach: smooth(since / tune.pickUpSeconds), weight: smooth((since - tune.pickUpSeconds) / (tune.risesSeconds - tune.pickUpSeconds)) };
  }
}

function smooth(share) {
  const within = Math.max(0, Math.min(1, share));
  return within * within * (3 - 2 * within);
}
