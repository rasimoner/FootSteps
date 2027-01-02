import GOAL_SHOW from '../../../../data/goal-show.json';
import { playbackRateOf } from '../../../match/duration-setting.js';
import { careerControl } from '../../../match/team-control.js';
import { tellGoal } from '../../../match/goal-story.js';
import { isPictureDue } from '../../frame-pace.js';
import { sampleNetStrike, sampleSceneBall } from '../ball-sample.js';
import { goalCrowdView } from '../scene-goal-crowd.js';
import { sampleSimulationScene } from '../scene-frame.js';
import { createCelebrationCamera } from './celebration-camera.js';
import { createCelebrationPicker, situationOf } from './celebration-choice.js';
import { createCelebrationStage } from './celebration-stage.js';
import { createGoalFilm } from './goal-film.js';
import { createGoalReplay } from './goal-replay.js';
import { createReplayPicture } from './goal-replay-picture.js';
import { createGoalShowControls } from './goal-show-controls.js';
import { createGoalShowScreen } from './goal-show-screen.js';
import { createGoalShowTimeline } from './goal-show-timeline.js';

const { timing } = GOAL_SHOW, MILLISECONDS = 1000, USERS = 'user';

/* What is on after a goal: the ball in the net, the celebration, the crowd and the replay. The match waits meanwhile and goes on from the
   very state it had. `scene` draws what is on the pitch (`paint`), as in play or from a given place. It gets ready for each
   picture of the replay (`prepare`) and is told when the match can go on (`finish`) or something went wrong (`fail`). */
export function createGoalShow(stage, surface, scene) { return new GoalShow(stage, surface, scene); }

class GoalShow {
  constructor(stage, surface, scene) {
    const film = createGoalFilm(scene.reel);
    Object.assign(this, { stage, surface, scene, film, timeline: null, animation: null, shownAt: -Infinity, picker: createCelebrationPicker(), replay: createGoalReplay(stage, film), picture: createReplayPicture(stage) });
    this.screen = createGoalShowScreen(surface, { skip: () => this.skip() });
    this.controls = createGoalShowControls(surface, { choose: kind => this.choose(kind), skip: () => this.skip() });
  }

  get active() { return !!this.timeline; }

  // Called with every picture of the match that the ring has kept.
  watch({ simulation }, { physicsTime }) { this.film.watch(simulation.events, physicsTime); }

  /* Takes over if there is a goal that has not been shown: the picture is its own from then on. One that was shown is over at once. */
  takesOver(match) {
    if (this.active) { this.isStale = true; return true; }
    const goal = goalIn(match);
    if (!goal || !mayShow(match)) return false;
    if (goal.time <= this.shownAt) { if (goal.time === this.shownAt) this.scene.finish(); return false; }
    this.start(match, goal);
    return true;
  }

  start(match, goal) {
    const { frame, previousFrame, accumulatorSeconds } = match.simulationPlayback, ours = goal.teamId === USERS, { manual } = careerControl(match), aspect = aspectOf(this.stage);
    const playback = { frame, previousFrame: previousFrame ?? frame, accumulatorSeconds }, time = sampleSimulationScene(playback).physicsTime, rate = playbackRateOf(match.speed);
    Object.assign(this, { match, goal, ours, playback, time, rate, shownAt: goal.time, roster: match.simulationRosterRevision, last: null, chosen: null, isPrepared: false });
    this.net = sampleNetStrike(frame, Infinity);
    this.story = tellGoal(match.simulation.events, goal);
    this.timeline = createGoalShowTimeline({ ours, isChosen: manual, startsIn: (goal.time - time) / rate, netSeconds: (this.net.time + timing.recordedAfterNetSeconds - goal.time) / rate });
    this.cast = { keys: this.stage.runtime.players.map(({ key }) => key), scorer: this.keyOf(goal.fromId), end: Math.sign(goal.toPos.x), aspect };
    this.setStage(frame, aspect);
    this.screen.open({ buttons: manual });
    if (manual) this.controls.open();
    this.draw(performance.now());
  }

  setStage(frame, aspect) {
    const { goal, ours } = this, ballAt = time => sampleSceneBall(frame, frame, time), scorer = frame.players.find(({ id }) => id === goal.fromId), resting = ballAt(goal.time + GOAL_SHOW.fetch.ballRestsSeconds);
    const metresToBall = scorer ? Math.hypot(resting.x - scorer.position.x, resting.z - scorer.position.y) : Infinity;
    const scene = { ours, kind: this.story.kind, metresToBall };
    this.kind = this.picker.pick(goal, scene);
    this.pitch = createCelebrationStage(frame, { goal, kind: this.kind, ours, ballAt, everybodyComes: situationOf(goal, scene) === 'lateWinner' });
    this.camera = createCelebrationCamera(aspect);
    if (this.pitch.scorer) this.planCamera();
  }

  planCamera() {
    const { actsAt, cheersUntil, liveSeconds } = this.timeline;
    this.camera.plan({ from: this.momentAt(liveSeconds), actsAt: this.momentAt(actsAt), until: this.momentAt(cheersUntil), kind: this.kind }, this.pitch);
  }

  // The moment of the match at which the show is so old. It runs as fast as the match did until the cut, and in real time from then on.
  momentAt(age) {
    const live = Math.min(age, this.timeline.liveSeconds);
    return this.goal.time + live * this.rate + (age - live);
  }

  keyOf(id) { return this.stage.runtime.players.find(player => player.id === id)?.key; }

  draw(now) {
    if (!this.active) return;
    this.animation = requestAnimationFrame(time => this.draw(time));
    if (!isPictureDue(now, this.last)) return;
    const seconds = this.last == null ? 0 : Math.min(timing.longestPictureSeconds, (now - this.last) / MILLISECONDS);
    this.last = now;
    try { this.goOn(seconds); } catch (error) { this.dispose(); this.scene.fail(error); }
  }

  // A paused show stands still, and is only drawn again when somebody asks for a picture.
  goOn(seconds) {
    if (!mayGoOn(this)) this.end();
    else if (!this.match.pause) this.show(seconds);
    else if (this.isStale && !this.scene.isBusy()) this.show(0);
  }

  show(seconds) {
    const { timeline } = this;
    this.isStale = false;
    timeline.advance(seconds);
    this.paintScreen();
    if (timeline.part === 'replay') this.showReplay(seconds);
    else this.showPitch();
    if (timeline.isOver) this.end();
  }

  // Comes before the picture, which has as much room as is left of it.
  paintScreen() {
    const { timeline: { part, isChoosing }, chosen, match } = this;
    this.screen.paint({ part, isChoosing, chosen, isPaused: match.pause });
  }

  showPitch() {
    const { timeline, pitch, camera } = this, { part } = timeline;
    this.time = this.momentAt(timeline.age);
    if (timeline.isActing && pitch.scorer && pitch.actsAt == null) pitch.celebrate(this.kind);
    const frame = this.frameNow();
    if (pitch.scorer) { camera.searchOn(pitch); camera.clearTheWay(pitch); }
    if (part === 'live') { this.scene.paint(frame, { isKept: this.time <= this.net.time + timing.recordedAfterNetSeconds }); return; }
    this.prepareReplay();
    if (!pitch.scorer) { timeline.skip(); return; }
    const view = part === 'crowd' ? goalCrowdView(frame, { goal: this.goal, userHome: this.match.userHome, aspect: this.cast.aspect, progress: timeline.partAge / timeline.partSeconds }) : camera.shot(pitch);
    this.scene.paint(frame, { shot: { kind: this.kind, view, grip: pitch.grip, cheersAt: this.cheersAt } });
  }

  // The crowd has a few seconds of cheers, and they are to last until the replay.
  get cheersAt() { return this.goal.time + (this.time - this.goal.time) * timing.crowdRate; }

  // The pitch as it is now: on the way to the last state of the match, and from there on by itself.
  frameNow() {
    const { playback, time, pitch } = this, { frame, previousFrame } = playback;
    if (time < frame.physicsTime) return sampleSimulationScene({ ...playback, accumulatorSeconds: time - previousFrame.physicsTime });
    const picture = sampleSimulationScene({ frame: { ...frame, physicsTime: time } }, { immediate: true });
    pitch.advance(time);
    return { ...picture, players: pitch.present(picture.players) };
  }

  prepareReplay() {
    if (this.isPrepared) { if (this.camera.isReady) this.replay.searchOn(); return; }
    this.isPrepared = true;
    this.replay.prepare(this.story, { ours: this.ours, net: this.net, cast: this.cast });
    this.steps = this.story.steps.map(step => ({ ...step, name: this.match.simulationNames[step.playerId] ?? '' }));
  }

  showReplay(seconds) {
    const { replay } = this;
    this.prepareReplay();
    if (!replay.isOn) replay.start();
    else replay.advance(seconds);
    if (replay.isOver) { this.timeline.finish(); return; }
    const view = replay.pose();
    this.scene.prepare(replay.time);
    this.picture.draw(view, this.screen.footHeight);
    this.screen.paintSteps(this.steps, replay.time);
  }

  choose(kind) {
    if (!this.active || !this.timeline.isChoosing || !this.pitch.scorer || this.match.pause) return;
    Object.assign(this, { kind, chosen: kind });
    this.timeline.choose();
    this.picker.remember(kind);
    this.pitch.celebrate(kind);
    this.planCamera();
  }

  skip() { if (this.active && !this.match.pause) this.timeline.skip(); }

  // The match goes on from where it waited.
  end() {
    if (!this.active) return;
    cancelAnimationFrame(this.animation);
    this.timeline = null;
    this.controls.close();
    this.screen.close();
    this.replay.stop();
    this.picture.close();
    this.scene.finish();
  }

  dispose() {
    if (this.active) cancelAnimationFrame(this.animation);
    this.timeline = null;
    this.controls.close();
    this.picture.close();
    this.screen.dispose();
  }
}

// The goal as the picture knows it, with what only the log says: the shot it came from and who prepared it.
function goalIn({ simulation, simulationPlayback: { frame: { phase, contacts } } }) {
  const goal = phase === 'goal' && contacts.findLast(({ type, toPos }) => type === 'goal' && toPos);
  if (!goal) return null;
  const { shotId, assistId } = simulation.events[goal.id];
  return { ...goal, shotId, assistId };
}

const isShownAtAll = ({ finished, requiredSubstitution, skipExperimental, speed }) => !finished && !requiredSubstitution && !skipExperimental && speed <= 1;

const mayShow = match => !match.pause && isShownAtAll(match);

const mayGoOn = ({ match, roster, surface }) => surface.isConnected && isShownAtAll(match) && match.simulationRosterRevision === roster;

const aspectOf = ({ renderer: { domElement: { clientWidth, clientHeight } } }) => clientWidth / Math.max(1, clientHeight);
