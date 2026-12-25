import { poseRecordedReplayCamera, REPLAY_CAMERA_MODES } from './recorded-replay-camera.js';
import { STAR_MOVES, createReplay } from '../match3d/newview/replay.js';
import { simulationWorldPoint } from './scene-frame.js';
import { chooseKeeperSaveArm, poseKeeperReplayContact } from './keeper-replay-contact.js';
import { recordScorpionContactPose } from './keeper-scorpion-pose.js';
import SCORPION from '../../../data/match-sim-scorpion.json';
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
    this.lastSaveTime = -Infinity;
    this.lastShotTime = -Infinity;
    this.lastStrikePictureAt = -Infinity;
    this.automatic = null; this.lastAutomaticAt = -Infinity; this.lastStarTime = -Infinity;
  }

  record(frame, forceSample = false) {
    if (this.playback) return;
    this.source.players = this.runtime.players.filter(player => !player.offPitch);
    const key = this.source.players.map(player => player.key).join(':');
    if (this.roster !== key) { this.buffer.clear(); this.latest = null; this.automatic = null; this.roster = key; }
    this.recordObservedContacts(frame);
    this.buffer.record(this.source, this.ball, forceSample || this.keepsStrikePicture(frame));
    const event = replayContact(frame);
    if (event) {
      event.key = this.source.players.find(player => player.id === event.fromId)?.key ?? event.key;
      this.latest = event;
    }
    this.recordAutomaticContact(frame);
  }

  /* The usual spacing of the kept pictures is wider than a step in a strike. Around one they are kept as close as a screen
     shows them, or slow motion would draw a slide between two of them. A pass can follow the button at once, so they are
     kept from the press on. */
  keepsStrikePicture({ physicsTime, ball }) {
    const since = physicsTime - this.lastStrikePictureAt, isDue = since < 0 || since >= SIM_VIEW_DATA.replay.strikeSampleSeconds;
    if (!isDue || !ball?.readied && !strikesAt(this.source.players, physicsTime)) return false;
    this.lastStrikePictureAt = physicsTime;
    return true;
  }

  recordAutomaticContact(frame) {
    const star = automaticReplayContact(frame);
    if (star && star.eventTime > this.lastStarTime) {
      star.key = this.source.players.find(player => player.id === star.fromId)?.key ?? star.key;
      this.automatic = star; this.lastStarTime = star.eventTime;
    }
  }

  recordObservedContacts(frame) {
    this.recordShotRelease(frame);
    this.recordSaveCrossing(frame);
    this.recordGoalCrossing(frame);
  }

  recordShotRelease(frame) {
    const shot = frame.contacts.findLast(event => event.type === 'shot' && event.time <= frame.physicsTime);
    if (!shot?.fromPos || shot.time <= this.lastShotTime) return;
    this.lastShotTime = shot.time;
    this.recordBallContact(shot, shot.fromPos, shot.height ?? 0);
  }

  recordBallContact(event, position, height) {
    // A real contact can fall between two ordinary rendered samples.
    const crossing = { ...this.source, S: { t: event.time }, ball: { p: simulationWorldPoint(position, height) } };
    this.buffer.record(crossing, this.ball, true);
  }

  recordSaveCrossing(frame) {
    const save = frame.contacts.findLast(event => event.type === 'save' && event.success && event.time <= frame.physicsTime);
    if (!save?.toPos || save.height == null || save.time <= this.lastSaveTime) return;
    this.lastSaveTime = save.time;
    const actor = this.source.players.find(player => player.id === save.fromId);
    const record = () => this.recordBallContact(save, save.toPos, save.height);
    if (actor && save.kind === 'scorpion') recordScorpionContactPose(actor, save.time, record);
    else record();
  }

  recordGoalCrossing(frame) {
    const goal = frame.contacts.findLast(event => event.type === 'goal' && event.time <= frame.physicsTime);
    if (!goal?.toPos || goal.time <= this.lastGoalTime) return;
    this.lastGoalTime = goal.time;
    this.recordBallContact(goal, goal.toPos, goal.height ?? 0);
  }

  canStartGoal(goal) {
    return goal.time === this.lastGoalTime && !!replayRange(this.buffer, this.goalEvent(goal));
  }

  startGoal(goal) { return this.canStartGoal(goal) && this.start(this.goalEvent(goal)); }

  goalEvent(goal) {
    const key = this.source.players.find(player => player.id === goal.fromId)?.key ?? `${goal.teamId}:${goal.fromId}`;
    return { type: 'goal', kind: 'goal', eventTime: goal.time, key, fromId: goal.fromId, direction: replayEventDirection(goal) };
  }

  start(event = this.latest, archived = null) {
    const range = archived ? archivedReplayRange(this.buffer, { event, archived }) : replayRange(this.buffer, event);
    if (this.playback || !range) return false;
    this.live.clear(); this.live.record(this.source, this.ball);
    const camera = this.camera;
    this.savedCamera = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov };
    this.playback = { ...event, ...range, time: range.start, view: 'broadcast' };
    this.selectSaveArm();
    return true;
  }

  selectSaveArm() {
    const playback = this.playback;
    if (!playback.saveContact || playback.saveContact.kind === 'catch') return;
    const actor = this.source.players.find(player => player.key === playback.key);
    if (!actor) return;
    // Select the contacting arm once from the actual recorded contact pose, not once per frame.
    this.buffer.apply(this.runtime,this.ball,playback.eventTime);
    playback.saveContact = { ...playback.saveContact, side:chooseKeeperSaveArm(actor,playback.saveContact.point) };
    this.live.apply(this.runtime,this.ball,0);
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
    this.applyPlayback(aspect);
  }

  seek(fraction, aspect) {
    const playback = this.playback;
    if (!playback || !Number.isFinite(fraction)) return;
    playback.time = playback.start + (playback.end - playback.start) * Math.min(1, Math.max(0, fraction));
    this.applyPlayback(aspect);
  }

  applyPlayback(aspect) {
    const playback = this.playback;
    this.buffer.apply(this.runtime, this.ball, playback.time);
    if (playback.saveContact) poseKeeperReplayContact(this.runtime,this.source.players.find(player=>player.key===playback.key),{ playback, ball:this.ball });
    for (const player of this.source.players) player.syncBody?.(player);
    this.applyCamera(aspect);
  }

  selectCamera(view, aspect) {
    if (!this.playback || !REPLAY_CAMERA_MODES.includes(view)) return false;
    this.playback.view = view;
    this.applyCamera(aspect);
    return true;
  }

  applyCamera(aspect) {
    const { key, time, direction, view } = this.playback;
    const star = this.buffer.posOf(key, time) ?? this.ball.position.clone();
    const actor = view === 'player' ? this.source.players.find(player => player.key === key) : null;
    poseRecordedReplayCamera(this.camera, { star, ball: this.ball.position, aspect, direction, view, rotation: actor?.model?.quaternion });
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

// From the last step before the contact to the first one after it.
function strikesAt(players, time) {
  return players.some(({ sceneSwings }) => {
    const { contactAt } = sceneSwings?.current?.strike ?? {};
    return contactAt != null && Math.abs(time - contactAt) <= SIM_VIEW_DATA.replay.strikeSeconds;
  });
}

function replayContact(frame) {
  const event = frame.contacts.findLast(event => event.time <= frame.physicsTime && replayKind(event));
  if (!event) return null;
  return { type: event.type, kind: replayKind(event), eventTime: event.time, key: `${event.teamId}:${event.fromId}`,
    fromId: event.fromId, direction: replayEventDirection(event, frame.players),
    ...(event.type === 'save' && event.kind !== 'scorpion' && event.toPos && event.height != null ? { saveContact: { point:simulationWorldPoint(event.toPos,event.height),
      kind:event.kind, reactionAt:event.reactionAt } } : {}) };
}

function replayEventDirection(event, players = []) {
  // Saves have no teamId in the engine log; the contact location identifies the defended goal.
  // A recorded crossing also remains correct if the teams have changed ends since the goal.
  const recordedEnd = ['goal', 'save'].includes(event.type) && Math.sign(event.toPos?.x);
  if (recordedEnd) return recordedEnd;
  const direction = players.find(player => player.id === event.fromId)?.direction
    ?? players.find(player => player.teamId === event.teamId)?.direction ?? 1;
  return event.type === 'save' ? -direction : direction;
}

function automaticReplayContact(frame) {
  const contacts = frame.contacts.filter(event => event.type !== 'goal' && automaticStar(event) && !pendingScorpionContact(event, frame.physicsTime));
  return replayContact({ ...frame, contacts });
}

// A chip can produce an actual scorpion later than the usual chip cutaway.
// Wait for its physical contact window, without changing ordinary or missed-shot replays.
function pendingScorpionContact(event, time) {
  return event.type === 'shot' && event.style === 'chip' && Number.isFinite(event.scorpionContactTime)
    && time <= event.scorpionContactTime + SCORPION.eligibility.contactToleranceSeconds;
}

function automaticStar(event) {
  if (event.type === 'save') return event.success && (event.kind === 'scorpion' || event.lastMoment || event.reachDifficulty >= SIM_VIEW_DATA.replay.automaticSaveDifficulty);
  return !!replayKind(event);
}

function replayKind(event) {
  if (event.type === 'shot' && ['chip', 'panenka', 'bicycle'].includes(event.style)) return event.style;
  const skill = recordedStarKind(event);
  if (skill) return skill;
  if (event.type === 'save' && event.success) return event.kind === 'scorpion' ? 'scorpion' : 'starsave';
  return event.type === 'goal' ? 'goal' : null;
}

function recordedStarKind(event) {
  if (event.type === 'skill' && !event.observed && STAR_MOVES[event.kind]) return event.kind;
  return event.type === 'pass' && STAR_MOVES[event.style] ? event.style : null;
}

function archivedReplayRange(record, { event, archived }) {
  if (!event) return null;
  const [first, last] = record.span(), { start, end } = archived;
  return first <= start && end <= last && start <= event.eventTime && event.eventTime <= end && end - start >= SIM_VIEW_DATA.replay.minimumSpan
    ? { start, end } : null;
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
