import MOVE_DATA from '../../data/moves.json';
import STAR_RECORDING_DATA from '../../data/star-recording.json';
import SIM_VIEW_DATA from '../../data/match-sim-view.json';
import { captureSimulationFrame } from './playback-frames.js';
import { packStarSceneFrames } from './star-scene-format.js';
import { validStarRecording, starRecordingRange } from './star-recording-format.js';

const states = new WeakMap();
const repertoire = new Set(MOVE_DATA.moves.filter(move => !move.keeper).map(move => move.id));
const point = position => [Math.round(position.x * STAR_RECORDING_DATA.coordinateScale), Math.round(position.y * STAR_RECORDING_DATA.coordinateScale)];

function createState(simulation) {
  return { cursor: simulation.events.length, tick: -1, frames: [], sceneFrames: [], pending: [], roster: [] };
}

export function discardStarRecording(simulation) { states.delete(simulation); }

function rosterOf(simulation) {
  return simulation.teams.flatMap(team => team.players.filter(player => !player.sentOff).map(player => [player.id, team.id, player.number ?? 0]));
}

function frameOf(simulation) {
  const players = simulation.teams.flatMap(team => team.players.filter(player => !player.sentOff));
  return [simulation.tick, ...point(simulation.ball.position), Math.round(simulation.ball.height * STAR_RECORDING_DATA.coordinateScale), ...players.flatMap(player => point(player.position))];
}

function observeFrame(state, simulation) {
  const roster = rosterOf(simulation);
  const continuous = state.tick + 1 === simulation.tick && state.half === simulation.match.half && JSON.stringify(roster) === JSON.stringify(state.roster);
  if (!continuous) { state.frames = []; state.sceneFrames = []; state.pending = []; }
  state.roster = roster; state.half = simulation.match.half; state.tick = simulation.tick;
  state.frames.push(frameOf(simulation));
  state.sceneFrames.push(sceneFrameOf(simulation));
  if (state.frames.length > STAR_RECORDING_DATA.maximumFrames) { state.frames.shift(); state.sceneFrames.shift(); }
}

function sceneFrameOf(simulation) {
  const frame = captureSimulationFrame(simulation);
  delete frame.statistics;
  frame.players = frame.players.filter(player => !player.sentOff);
  return frame;
}

export const starRecordingPlayer = event => event.type === 'firstTouch' ? event.toId : event.fromId;

export function starRecordingMove(event, previousShot) {
  if (event.type === 'skill' && event.observed === false && repertoire.has(event.kind)) return event.kind;
  if (event.type === 'shot' && ['chip', 'panenka', 'bicycle'].includes(event.style)) return event.style;
  if (event.type === 'pass' && ['nolook', 'flairpass', 'backheel', 'rabona'].includes(event.style)) return event.style;
  if (event.type === 'firstTouch') return receivingHighlight(event);
  return saveHighlight(event, previousShot);
}

function receivingHighlight(event) { return event.success && event.style === 'trap' ? event.style : null; }

function saveHighlight(event, previousShot) {
  if (event.type === 'save' && event.kind === 'scorpion' && event.success && event.onTarget) return 'scorpion';
  if (isPenaltySave(event, previousShot)) return 'pensave';
  return isStarSave(event) ? 'starsave' : null;
}

function isPenaltySave(event, previousShot) {
  return event.type === 'save' && event.success && event.onTarget && previousShot?.penalty && previousShot.fromId === event.toId;
}

export function starRecordingEventKind(simulation, index) {
  const event = simulation.events[index];
  if (event.type !== 'save') return starRecordingMove(event);
  const shot = simulation.events.slice(0, index).findLast(candidate => candidate.type === 'shot');
  return starRecordingMove(event, shot);
}

function isStarSave(event) {
  return event.type === 'save' && event.success && event.onTarget && (event.lastMoment || event.reachDifficulty >= SIM_VIEW_DATA.replay.automaticSaveDifficulty);
}

function selectEvent(state, simulation, index) {
  const event = simulation.events[index], kind = starRecordingEventKind(simulation, index);
  if (!kind || event.teamId && event.teamId !== 'user') return;
  const player = state.roster.find(row => row[0] === starRecordingPlayer(event) && row[1] === 'user');
  if (!player || state.pending.length >= STAR_RECORDING_DATA.maximumPending) return;
  const candidate = recordedEvent(event, { index, kind, player });
  const range = starRecordingRange(candidate);
  if (range && state.frames[0][0] <= range.start) state.pending.push(candidate);
}

function recordedEvent(event, { index, kind, player }) {
  const recording = { index, kind, playerId: player[0], teamId: player[1], tick: event.tick, time: event.time, matchTime: event.matchTime };
  if (event.type === 'skill' && (event.startedAt !== undefined || ['pirouette', 'flairnutmeg'].includes(kind))) {
    // Missing starts for these completed multi-step moves must not become short legacy clips.
    recording.startedAt = event.startedAt ?? null;
  }
  return recording;
}

function collectReady(state) {
  const ready = [];
  state.pending = state.pending.filter(event => {
    const range = starRecordingRange(event);
    if (state.tick < range.end) return true;
    const frames = state.frames.filter(frame => frame[0] >= range.start && frame[0] <= range.end);
    const recording = { version: STAR_RECORDING_DATA.version, event, roster: state.roster, frames };
    if (validStarRecording(recording)) {
      const scene = packStarSceneFrames(state.sceneFrames.filter(frame => frame.tick >= frames[0][0] && frame.tick <= frames.at(-1)[0]));
      if (scene) recording.scene = scene;
      ready.push(recording);
    }
    return false;
  });
  return ready;
}

// Observation is independent of the paint loop and never writes to the simulation or the RNG.
export function observeStarRecording(simulation) {
  if (!states.has(simulation)) states.set(simulation, createState(simulation));
  const state = states.get(simulation);
  if (state.tick === simulation.tick) return [];
  observeFrame(state, simulation);
  while (state.cursor < simulation.events.length) {
    const index = state.cursor++;
    selectEvent(state, simulation, index);
  }
  return collectReady(state);
}
