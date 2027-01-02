import MATCH_SIM_DATA from '../../../../data/match-sim.json';
import GOAL_SHOW from '../../../../data/goal-show.json';
import { celebrationWay } from './celebration-way.js';
import { isDown, stepWalkers } from './player-steering.js';
import { createBallFetcher } from './ball-fetcher.js';

const { acts, mates: MATES, opponents: OPPONENTS, motion, fetch: FETCH } = GOAL_SHOW, SECONDS_PER_TICK = MATCH_SIM_DATA.clock.stepSeconds, KEEPER = 'GK', ROUNDING = 1e-6;

/* The pitch after a goal, while the match stands still: everybody goes on from where the last state of it has him, and then the scorer
   celebrates, his mates come to him and the others turn away. `goal` is the event, `kind` the celebration, `ballAt` says where the
   ball is at a moment and `everybodyComes` whether the whole team runs to him and not only who is near. */
export function createCelebrationStage(frame, context) { return new CelebrationStage(frame, context); }

class CelebrationStage {
  constructor(frame, { goal, kind, ours, ballAt, everybodyComes = false }) {
    Object.assign(this, { goal, kind, ours, ballAt, everybodyComes, time: frame.physicsTime, startedAt: frame.physicsTime, actsAt: null, eyeOf: null, stepSeconds: motion.stepSeconds });
    this.end = Math.sign(goal.toPos.x);
    this.walkers = frame.players.filter(({ sentOff }) => !sentOff).map(player => walkerOf(player, { goal, time: frame.physicsTime }));
    this.scorer = this.walkers.find(({ isScorer }) => isScorer) ?? null;
    if (this.scorer) this.prepare();
  }

  prepare() {
    const others = this.walkers.filter(walker => walker !== this.scorer && !walker.isKeeper), near = others.filter(({ isMate }) => isMate).toSorted((left, right) => apart(left, this.scorer) - apart(right, this.scorer));
    near.forEach((mate, order) => { mate.order = order; });
    others.filter(({ isMate }) => !isMate).forEach((opponent, order) => { opponent.order = order; });
    this.greeters = near.slice(0, MATES.greets);
    this.setOff();
  }

  // Where he runs to depends on what he is going to do.
  setOff() {
    this.fetcher = this.kind === 'fetchBall' ? createBallFetcher(this.ballAt(this.goal.time + FETCH.ballRestsSeconds)) : null;
    const [mate] = this.greeters;
    if (acts[this.kind].goesBack) this.way = unit({ x: -this.end, z: -Math.sign(this.scorer.z) * motion.backAslant });
    else if (this.kind === 'highFive' && mate) this.way = unit({ x: mate.x - this.scorer.x, z: mate.z - this.scorer.z });
    else this.way = celebrationWay(this.scorer, this.walkers.filter(walker => walker !== this.scorer), this.end);
  }

  // What he does from now on. Chosen by the player it may be another one than he has set off for.
  celebrate(kind = this.kind) {
    if (kind !== this.kind) { this.kind = kind; this.setOff(); }
    this.actsAt = this.time;
  }

  // `eyeOf` says where the camera is for how everybody stands.
  look(eyeOf) { this.eyeOf = eyeOf; }

  get sightLine() { return this.eyeOf ? { eye: this.eyeOf(this), scorer: this.scorer } : null; }

  // In steps that are even, and short enough for everybody to go round the others, up to the very moment of the picture.
  advance(time) {
    const left = time - this.time, steps = Math.ceil(left / this.stepSeconds - ROUNDING);
    for (let step = 0; step < steps; step++) this.step(left / steps);
  }

  step(seconds) {
    this.time += seconds;
    const { sightLine } = this;
    if (this.scorer) this.direct({ seconds, sightLine });
    stepWalkers(this.walkers, { time: this.time, seconds, sightLine });
  }

  direct({ seconds, sightLine }) {
    this.directScorer();
    for (const walker of this.walkers) {
      if (walker === this.scorer) continue;
      if (walker.slide) slideOn(walker, this.time - seconds);
      else if (this.greeters.includes(walker)) this.directGreeter(walker, sightLine);
      else if (walker.isMate) this.directMate(walker);
      else this.directOpponent(walker);
    }
  }

  directScorer() {
    const { scorer, actsAt, time, slapsWith } = this, acting = actsAt == null ? null : time - actsAt;
    if (this.fetcher) { this.fetcher.direct(scorer, time); return; }
    if (slapsWith) this.way = unit({ x: slapsWith.x - scorer.x, z: slapsWith.z - scorer.z });
    if (acting != null && this.isMet(acting)) this.gestureOfScorer(acting);
    const pace = this.waitsForMate() ? 0 : this.paceOfScorer(acts[this.kind], acting);
    scorer.aim = pace > 0 ? { ...placeAhead(scorer, this.way), pace } : null;
    scorer.faces = slapsWith ?? { x: scorer.x + this.way.x, z: scorer.z + this.way.z };
  }

  // Who he is going to slap hands with, if that is how he celebrates.
  get slapsWith() { return this.kind === 'highFive' ? this.greeters[0] : undefined; }

  gestureOfScorer(acting) {
    const { scorer, time, kind } = this, { kneels } = acts[kind];
    scorer.gesture = { action: kind, time: scorer.gesture?.time ?? time, onKnees: kneels ? smooth(acting, kneels) : undefined };
  }

  waitsForMate() {
    const { scorer, slapsWith } = this;
    return slapsWith && (scorer.gesture || apart(slapsWith, scorer) < MATES.meets.stopsMetres);
  }

  paceOfScorer(act, acting) {
    if (acting == null) return act.runUp ?? (this.ours ? acts.runUp.pace : acts.runUp.theirsPace);
    return act.pace[acting < act.slowsAt ? 0 : 1];
  }

  // Two who are going to slap hands begin once they are near enough for it.
  isMet(acting) {
    const { slapsWith: mate } = this;
    return !mate || this.scorer.gesture || acting > MATES.meets.waitsSeconds || apart(mate, this.scorer) < MATES.meets.withinMetres;
  }

  directGreeter(mate, sightLine) {
    const { scorer } = this, { order } = mate;
    if (this.time < this.startedAt + MATES.startsAfter[order]) return;
    mate.slapsHands = mate === this.slapsWith;
    const place = mate.slapsHands ? meetingPlace(scorer, mate) : slotOf(this, { mate, sightLine });
    mate.aim = { ...place, pace: MATES.pace, vx: scorer.vx, vz: scorer.vz };
    Object.assign(mate, { faces: scorer, looksAlways: mate.slapsHands && apart(mate, scorer) < MATES.meets.withinMetres });
    if (scorer.gesture && !mate.gesture && apart(mate, scorer) < MATES.gestureWithinMetres && !isDown(mate, this.time)) mate.gesture = gestureOfGreeter(this, order);
  }

  // The ones who are further off come a few metres closer, or all the way, or cheer where they are.
  directMate(mate) {
    const { others } = MATES, { order = 0 } = mate, starts = this.startedAt + MATES.startsAfter[order % MATES.startsAfter.length];
    if (this.time < starts || !this.ours && mate.isKeeper) return;
    mate.faces = this.scorer;
    if (!mate.isKeeper) mate.aim = this.wayToScorer(mate);
    if (this.actsAt != null) mate.gesture ??= { action: others.gestures[order % others.gestures.length], time: this.time };
  }

  wayToScorer(mate) {
    const { metres, pace, everybodysPace } = MATES.others;
    if (this.everybodyComes) return { ...placeTowards(mate, this.scorer, Infinity), pace: everybodysPace };
    mate.goal ??= placeTowards(mate, this.scorer, metres);
    return { ...mate.goal, pace };
  }

  directOpponent(opponent) {
    const { order = 0 } = opponent, starts = this.startedAt + OPPONENTS.startsAfter[order % OPPONENTS.startsAfter.length];
    if (this.time < starts || isDown(opponent, this.time)) return;
    const stands = opponent.isKeeper || order % Math.round(1 / OPPONENTS.standsShare) === 0;
    opponent.goal ??= stands ? null : placeTowards(opponent, { x: 0, z: 0 }, OPPONENTS.metres);
    opponent.aim = opponent.goal && { ...opponent.goal, pace: OPPONENTS.pace };
    opponent.faces ??= { x: 0, z: opponent.z };
    opponent.gesture ??= { action: OPPONENTS.gestures[order % OPPONENTS.gestures.length], time: this.time };
  }

  /* The same pitch, for a look at what is going to happen: it goes on by itself and leaves this one alone. */
  foresee() {
    const copy = Object.assign(Object.create(CelebrationStage.prototype), this, { walkers: this.walkers.map(walker => ({ ...walker })) });
    const same = walker => copy.walkers[this.walkers.indexOf(walker)];
    Object.assign(copy, { stepSeconds: motion.foreseenStepSeconds, scorer: same(this.scorer), greeters: this.greeters.map(same), fetcher: this.fetcher?.copy() ?? null });
    return copy;
  }

  // Somebody who lies on the grass or slides over it hides little.
  isLow(walker) { return walker.isLow && isDown(walker, this.time); }

  get grip() { return this.fetcher?.grip(this.time, this.scorer) ?? null; }

  // The men as the picture wants them. Whoever does something of his own kind no longer follows his last strike through.
  present(players) {
    const staged = new Map(this.walkers.map(walker => [walker.id, walker]));
    return players.map(player => staged.has(player.id) ? presented(player, staged.get(player.id)) : player);
  }
}

function walkerOf(player, { goal, time }) {
  const { id, slot, teamId, position, velocity, heading, duel, keeper } = player, isKeeper = slot === KEEPER, isScorer = id === goal.fromId;
  return { id, isKeeper, isScorer, isMate: teamId === goal.teamId, x: position.x, z: position.y, vx: velocity.x, vz: velocity.y, heading: Math.PI / 2 - heading,
    freeAt: freeAgainAt(player, time), slide: keeper?.down?.slideTicks > 0 ? { x: keeper.down.x, z: keeper.down.y, until: time + keeper.down.slideTicks * SECONDS_PER_TICK } : null,
    isLow: duel?.state === 'grounded' || !!duel?.leap?.kind, aim: null, faces: null, gesture: null };
}

// When he is on his feet again who lies on the grass, slides or is in the air.
function freeAgainAt({ duel, keeperPresentation }, time) {
  const busy = duel && !['idle', 'jockey'].includes(duel.state) || duel?.leap ? duel.untilTick * SECONDS_PER_TICK : 0;
  return Math.max(time, busy, upAgainAt(keeperPresentation?.attempts?.at(-1), duel));
}

// A keeper the match has not got up from his last dive yet stays where he lies: nothing says how he would.
function upAgainAt(dive, duel) {
  if (!dive) return 0;
  return dive.upAt ?? (duel?.state === 'grounded' ? Infinity : 0);
}

function slideOn(keeper, time) {
  const { x, z, until } = keeper.slide, left = until - time;
  if (left <= 0) { keeper.slide = null; return; }
  Object.assign(keeper, { vx: (x - keeper.x) / left, vz: (z - keeper.z) / left });
}

function smooth(at, [from, to]) {
  const share = clamp01((at - from) / (to - from));
  return share * share * (3 - 2 * share);
}

const clamp01 = value => Math.max(0, Math.min(1, value));

const apart = (left, right) => Math.hypot(left.x - right.x, left.z - right.z);

function unit({ x, z }) {
  const length = Math.hypot(x, z);
  return length > 0 ? { x: x / length, z: z / length } : { x: 1, z: 0 };
}

const placeAhead = ({ x, z }, way) => ({ x: clamp(x + way.x * motion.aheadMetres, motion.edge.x - motion.goal.netDepth), z: clamp(z + way.z * motion.aheadMetres, motion.edge.z - 1) });

function placeTowards(from, to, metres) {
  const way = unit({ x: to.x - from.x, z: to.z - from.z }), reach = Math.min(metres, Math.max(0, apart(from, to) - MATES.gestureWithinMetres));
  return { x: from.x + way.x * reach, z: from.z + way.z * reach };
}

const clamp = (value, most) => Math.max(-most, Math.min(most, value));

/* Where a mate comes to beside the scorer, seen from the camera: at his sides and behind him, never before him. Until the camera is
   known the way he runs stands for it. */
function slotOf({ scorer, way, kind }, { mate, sightLine }) {
  const towardsEye = sightLine ? unit({ x: sightLine.eye.x - scorer.x, z: sightLine.eye.z - scorer.z }) : way, right = { x: towardsEye.z, z: -towardsEye.x };
  const slot = MATES.slots[mate.order], slides = acts[kind].slides ? MATES.slides : null;
  mate.side ??= mate.order === 1 ? -1 : Math.sign((mate.x - scorer.x) * right.x + (mate.z - scorer.z) * right.z) || 1;
  const across = slides ? Math.sign(slot.across) * slides.across : slot.across, ahead = slot.ahead;
  return { x: scorer.x + right.x * across * mate.side + towardsEye.x * ahead, z: scorer.z + right.z * across * mate.side + towardsEye.z * ahead };
}

// Face to face, each with his right hand before the other's. Once they have begun neither goes round the other.
function meetingPlace(scorer, mate) {
  const between = mate.meetsFrom ?? unit({ x: mate.x - scorer.x, z: mate.z - scorer.z }), { metres, aside } = MATES.meets;
  if (scorer.gesture) mate.meetsFrom = between;
  return { x: scorer.x + between.x * metres - between.z * aside, z: scorer.z + between.z * metres + between.x * aside };
}

function gestureOfGreeter({ kind, scorer, time }, order) {
  if (kind === 'highFive' && order === 0) return { action: 'highFive', time: scorer.gesture.time };
  return { action: MATES.gestures[order], time };
}

function presented(player, { x, z, vx, vz, heading, gesture }) {
  return { ...player, position: { x, y: 0, z }, velocity: { x: vx, y: 0, z: vz }, heading, facing: heading, motionMode: null, strike: gesture ? null : player.strike, push: null,
    ...(gesture ? { celebration: gesture } : {}) };
}
