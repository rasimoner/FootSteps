import * as THREE from 'three';
import { STAR_MOVES, createReplay } from '../match3d/newview/replay.js';
import { simulationWorldPoint } from './scene-frame.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

export function createSimulationReplay(runtime, ball, camera) { return new RecordedSimulationReplay(runtime, ball, camera); }

class RecordedSimulationReplay {
  constructor(runtime, ball, camera) {
    const settings = SIM_VIEW_DATA.replay;
    this.runtime = runtime; this.ball = ball; this.camera = camera;
    this.buffer = createReplay({ frames: settings.frames, minDt: settings.minimumSeconds });
    this.live = createReplay({ frames: 1, minDt: 0 });
    this.source = { S: runtime.S, players: runtime.players, ball: { p: ball.position } };
    this.roster = ''; this.latest = null; this.playback = null;
    this.lastGoalTime = -Infinity;
    this.automatic = null; this.lastAutomaticAt = -Infinity; this.lastStarTime = -Infinity;
  }

  record(frame) {
    if (this.playback) return;
    this.source.players = this.runtime.players.filter(player => !player.offPitch);
    const key = this.source.players.map(player => player.key).join(':');
    if (this.roster !== key) { this.buffer.clear(); this.latest = null; this.automatic = null; this.roster = key; }
    this.recordGoalCrossing(frame);
    this.buffer.record(this.source, this.ball);
    const event = replayContact(frame);
    if (event) {
      event.key = this.source.players.find(player => player.id === event.fromId)?.key ?? event.key;
      this.latest = event;
    }
    const star = automaticReplayContact(frame);
    if (star && star.eventTime > this.lastStarTime) {
      star.key = this.source.players.find(player => player.id === star.fromId)?.key ?? star.key;
      this.automatic = star; this.lastStarTime = star.eventTime;
    }
  }

  recordGoalCrossing(frame) {
    const goal = frame.contacts.findLast(event => event.type === 'goal' && event.time <= frame.physicsTime);
    if (!goal?.toPos || goal.time <= this.lastGoalTime) return;
    this.lastGoalTime = goal.time;
    const crossing = { ...this.source, S: { t: goal.time }, ball: { p: simulationWorldPoint(goal.toPos, goal.height ?? 0) } };
    this.buffer.record(crossing, this.ball, true);
  }

  canStartGoal(goal) {
    return goal.time === this.lastGoalTime && !!replayRange(this.buffer, this.goalEvent(goal));
  }

  startGoal(goal) { return this.canStartGoal(goal) && this.start(this.goalEvent(goal)); }

  goalEvent(goal) {
    const key = this.source.players.find(player => player.id === goal.fromId)?.key ?? `${goal.teamId}:${goal.fromId}`;
    return { type: 'goal', kind: 'goal', eventTime: goal.time, key, fromId: goal.fromId };
  }

  start(event = this.latest) {
    if (this.playback || !replayRange(this.buffer, event)) return false;
    this.live.clear(); this.live.record(this.source, this.ball);
    const camera = this.camera;
    this.savedCamera = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov };
    const range = replayRange(this.buffer, event);
    this.playback = { ...event, ...range, time: range.start };
    return true;
  }

  startAutomatic(physicsTime, allowed) {
    const event = this.automatic, settings = SIM_VIEW_DATA.replay;
    if (!event || !allowed || physicsTime < event.eventTime + settings.postSeconds) return false;
    if (physicsTime - this.lastAutomaticAt < settings.automaticGapSeconds || !this.start(event)) return false;
    this.automatic = null; this.lastAutomaticAt = physicsTime;
    return true;
  }

  advance(seconds, aspect) {
    if (!this.playback) return;
    const playback = this.playback;
    playback.time = Math.min(playback.end, playback.time + Math.max(0, seconds) * replaySpeed(playback));
    this.buffer.apply(this.runtime, this.ball, playback.time);
    for (const player of this.source.players) player.syncBody?.(player);
    const star = this.buffer.posOf(playback.key, playback.time) ?? this.ball.position.clone();
    poseRecordedReplayCamera(this.camera, { star, ball: this.ball.position, aspect });
  }

  stop() {
    if (!this.playback) return;
    this.live.apply(this.runtime, this.ball, 0);
    for (const player of this.source.players) player.syncBody?.(player);
    const camera = this.camera;
    camera.position.copy(this.savedCamera.position); camera.quaternion.copy(this.savedCamera.quaternion); camera.fov = this.savedCamera.fov;
    camera.updateProjectionMatrix(); this.playback = null;
  }

  get complete() { return this.playback && this.playback.time >= this.playback.end; }
  get active() { return !!this.playback; }
  get metadata() { return this.playback ? { ...this.playback } : null; }
  get canStart() { return !!replayRange(this.buffer, this.latest); }
  get count() { return this.buffer.count; }
  get estimatedBytes() { return SIM_VIEW_DATA.replay.frames * (this.source.players.length * SIM_VIEW_DATA.replay.actorStrideBytes + SIM_VIEW_DATA.replay.ballStrideBytes); }
}

function replayContact(frame) {
  const event = frame.contacts.findLast(event => event.time <= frame.physicsTime && replayKind(event));
  return event ? { type: event.type, kind: replayKind(event), eventTime: event.time, key: `${event.teamId}:${event.fromId}`, fromId: event.fromId } : null;
}

function automaticReplayContact(frame) {
  const contacts = frame.contacts.filter(event => event.type !== 'goal' && automaticStar(event));
  return replayContact({ ...frame, contacts });
}

function automaticStar(event) {
  if (event.type === 'save') return event.success && (event.lastMoment || event.reachDifficulty >= SIM_VIEW_DATA.replay.automaticSaveDifficulty);
  return !!replayKind(event);
}

function replayKind(event) {
  if (event.type === 'shot' && ['chip', 'panenka'].includes(event.style)) return event.style;
  const skill = recordedStarKind(event);
  if (skill) return skill;
  if (event.type === 'save' && event.success) return 'starsave';
  return event.type === 'goal' ? 'goal' : null;
}

function recordedStarKind(event) {
  if (event.type === 'skill' && !event.observed && STAR_MOVES[event.kind]) return event.kind;
  return event.type === 'pass' && STAR_MOVES[event.style] ? event.style : null;
}

function replayRange(record, event) {
  if (!event) return null;
  const [first, last] = record.span(), settings = SIM_VIEW_DATA.replay;
  if (event.eventTime < first || event.eventTime > last) return null;
  const goal = event.type === 'goal';
  const start = Math.max(first, event.eventTime - (goal ? settings.goalPreSeconds : settings.preSeconds));
  const end = goal ? event.eventTime : Math.min(last, event.eventTime + settings.postSeconds);
  return end - start >= settings.minimumSpan ? { start, end } : null;
}

export function replaySpeed(event) {
  return event.type === 'goal' ? SIM_VIEW_DATA.replay.goalSpeed : SIM_VIEW_DATA.replay.speed;
}

function poseRecordedReplayCamera(camera, { star, ball, aspect }) {
  const settings = SIM_VIEW_DATA.replay.camera, tall = aspect < settings.tallAspect;
  const up = Math.max(0, ball.y - SIM_VIEW_DATA.replay.ballRadius), separation = Math.hypot(ball.x - star.x, ball.z - star.z);
  const pull = Math.max(1 + Math.min(settings.maximumAirPull, up * settings.airPull),
    (separation * (tall ? settings.tallSeparation : settings.wideSeparation) + settings.margin) / settings.span);
  const weight = separation > settings.separationThreshold ? settings.farBallWeight : settings.nearBallWeight + Math.min(settings.maximumBallWeight, up * settings.ballHeightWeight);
  star.lerp(ball.clone().setY(0), weight);
  camera.position.copy(star).add(new THREE.Vector3(settings.x * pull, (tall ? settings.tallHeight : settings.wideHeight) * pull, (tall ? settings.tallDepth : settings.wideDepth) * pull));
  camera.fov = tall ? settings.tallFov : settings.wideFov;
  camera.aspect = aspect; camera.updateProjectionMatrix();
  camera.lookAt(star.setY(settings.lookHeight + Math.min(settings.maximumLookLift, up * settings.lookLift)));
}
