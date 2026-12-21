import MATCH_SIM_DATA from '../../data/match-sim.json';
import MOVE_DATA from '../../data/moves.json';
import STAR_RECORDING_DATA from '../../data/star-recording.json';

import { trimStarScenes } from './star-scene-format.js';

const recordingCharacters = clip => JSON.stringify({ version: clip.version, event: clip.event, roster: clip.roster, frames: clip.frames }).length;
const clipKeys = new Set(['version', 'event', 'roster', 'frames', 'scene']);
const names = new Set([...MOVE_DATA.moves.map(move => move.id), ...MOVE_DATA.keeperSaves]);
const roles = new Set(['user', 'opponent']);
const validId = value => Number.isSafeInteger(value) || typeof value === 'string' && /^[a-zA-Z0-9-]{1,32}$/.test(value);

function validEvent(event) {
  return !!event && event.teamId === 'user' && validId(event.playerId) && names.has(event.kind)
    && validEventTime(event);
}

function validEventTime(event) {
  return Number.isSafeInteger(event.index) && event.index >= 0 && Number.isSafeInteger(event.tick) && event.tick >= 0
    && Number.isFinite(event.time) && event.time >= 0 && Number.isFinite(event.matchTime) && event.matchTime >= 0 && event.matchTime <= MATCH_SIM_DATA.match.fullSeconds;
}

function validRoster(roster, event) {
  if (!Array.isArray(roster) || !roster.length || roster.length > STAR_RECORDING_DATA.maximumPlayers) return false;
  if (!roster.every(row => Array.isArray(row) && row.length === 3 && validId(row[0]) && roles.has(row[1]) && Number.isInteger(row[2]) && row[2] >= 0 && row[2] <= 99)) return false;
  return new Set(roster.map(row => JSON.stringify(row.slice(0, 2)))).size === roster.length
    && roster.some(row => row[0] === event.playerId && row[1] === event.teamId);
}

export function starRecordingRange(event) {
  const { stepSeconds, epsilon } = MATCH_SIM_DATA.clock;
  const { preTicks, postTicks, maximumFrames, skillStartLeadTicks } = STAR_RECORDING_DATA;
  let start = event.tick - preTicks;
  if (event.startedAt !== undefined) {
    if (!Number.isFinite(event.startedAt) || event.startedAt < 0 || event.startedAt > event.time) return null;
    const lead = Math.max(0, Math.floor((event.startedAt + epsilon) / stepSeconds) - skillStartLeadTicks);
    start = Math.min(start, lead);
  }
  const end = event.tick + postTicks;
  return start >= 0 && end - start + 1 <= maximumFrames ? { start, end } : null;
}

function validFrames(frames, roster, event) {
  if (!Array.isArray(frames) || frames.length < STAR_RECORDING_DATA.minimumFrames || frames.length > STAR_RECORDING_DATA.maximumFrames) return false;
  const range = starRecordingRange(event);
  return !!range && frames.every((frame, index) => validFrame(frame, roster.length, index ? frames[index - 1][0] + 1 : null))
    && frames[0][0] === range.start && frames.at(-1)[0] === range.end;
}

function validFrame(frame, players, nextTick) {
  return Array.isArray(frame) && frame.length === 4 + players * 2 && Number.isSafeInteger(frame[0]) && frame[0] >= 0
    && (nextTick == null || frame[0] === nextTick) && frame.slice(1).every(value => Number.isSafeInteger(value) && Math.abs(value) <= STAR_RECORDING_DATA.coordinateLimit);
}

export function validStarRecording(clip) {
  return !!clip && clip.version === STAR_RECORDING_DATA.version && Object.keys(clip).every(key => clipKeys.has(key)) && validEvent(clip.event)
    && validRoster(clip.roster, clip.event) && validFrames(clip.frames, clip.roster, clip.event)
    && recordingCharacters(clip) <= STAR_RECORDING_DATA.maximumClipCharacters;
}

export function incompleteLegacyStar(recording) {
  return recording?.event?.kind === 'pirouette' && recording.event.startedAt === undefined;
}

export function trimStarRecordings(list) {
  let characters = 0, count = 0;
  for (let index = list.length - 1; index >= 0; index--) {
    const clip = list[index]?.recording;
    if (clip === undefined) continue;
    if (validStarRecording(clip) && count < STAR_RECORDING_DATA.maximumClips && characters + recordingCharacters(clip) <= STAR_RECORDING_DATA.maximumTotalCharacters) {
      count++; characters += recordingCharacters(clip);
    } else list.splice(index, 1);
  }
  trimStarScenes(list);
}
