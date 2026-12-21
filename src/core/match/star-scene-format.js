import STAR_RECORDING_DATA from '../../data/star-recording.json';
import { compressSimulationArchive, decompressSimulationArchive, SIMULATION_ARCHIVE_ENCODING } from './archive-codec.js';

const data = STAR_RECORDING_DATA;
const sceneKeys = new Set(['version', 'data', 'match']);

export function packStarSceneFrames(frames) {
  const json = JSON.stringify(frames);
  if (json.length > data.maximumDecodedSceneCharacters) return null;
  const packed = compressSimulationArchive(json);
  if (packed.length > data.maximumSceneCharacters) return null;
  return { version: data.sceneVersion, data: packed };
}

export function validStarSceneEnvelope(scene) {
  return !!scene && scene.version === data.sceneVersion && typeof scene.data === 'string'
    && scene.data.length > 2 && scene.data.length <= data.maximumSceneCharacters && !/[^\u0100-\u80ff]/.test(scene.data)
    && Object.keys(scene).every(key => sceneKeys.has(key)) && validMatchMetadata(scene.match);
}

function validMatchMetadata(match) {
  if (match === undefined) return true;
  return !!match && typeof match.home === 'string' && typeof match.away === 'string' && typeof match.userHome === 'boolean'
    && !!match.simulationNames && JSON.stringify(match).length <= data.maximumSceneMetadataCharacters;
}

export function readStarSceneFrames(recording) {
  if (!validStarSceneEnvelope(recording.scene)) throw new TypeError('Invalid 3D recording.');
  const frames = JSON.parse(decompressSimulationArchive(recording.scene.data, SIMULATION_ARCHIVE_ENCODING, data.maximumDecodedSceneCharacters));
  if (!Array.isArray(frames) || frames.length !== recording.frames.length) throw new TypeError('Invalid 3D frames.');
  if (!frames.every((frame, index) => matchesSceneFrame(frame, { recording, index }))) throw new TypeError('3D frames do not match the recorded pitch.');
  return frames;
}

function matchesSceneFrame(frame, { recording, index }) {
  const compact = recording.frames[index];
  return frame?.tick === compact[0] && Number.isFinite(frame.physicsTime) && Array.isArray(frame.contacts)
    && Array.isArray(frame.players) && frame.players.length === recording.roster.length
    && matchesBall(frame.ball, compact)
    && frame.players.every((player, i) => matchesScenePlayer(player, { row: recording.roster[i], compact, i }));
}

const quantize = value => Math.round(value * data.coordinateScale);

function matchesBall(ball, frame) {
  return !!ball?.position && quantize(ball.position.x) === frame[1] && quantize(ball.position.y) === frame[2]
    && quantize(ball.height) === frame[3] && validPoint(ball.velocity);
}

function validPoint(point) { return !!point && Number.isFinite(point.x) && Number.isFinite(point.y); }

function matchesScenePlayer(player, { row, compact, i }) {
  return sameScenePlayer(player, row) && validPoint(player.position) && validPoint(player.velocity) && Number.isFinite(player.heading)
    && quantize(player.position.x) === compact[4 + i * 2] && quantize(player.position.y) === compact[5 + i * 2]
    && !!player.keeper && !!player.duel;
}

function sameScenePlayer(player, row) {
  return player?.id === row[0] && player.teamId === row[1] && player.number === row[2];
}

export function trimStarScenes(list) {
  let total = 0;
  for (let index = list.length - 1; index >= 0; index--) {
    const recording = list[index]?.recording, scene = recording?.scene;
    if (scene === undefined) continue;
    if (!validStarSceneEnvelope(scene) || total + scene.data.length > data.maximumTotalSceneCharacters) delete recording.scene;
    else total += scene.data.length;
  }
}
