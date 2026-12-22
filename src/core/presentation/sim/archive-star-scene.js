import { updateRosterDetail, releaseRosterGeometry } from './roster-model-detail.js';
import { loadCareerRosterModels, stadiumActorPresentation } from './stadium-pilot-adapter.js';
import { loadSimulationSceneAssets, createSimulationStage } from './scene-stage.js';
import { createSimulationActors } from './scene-actors.js';
import { createSimulationBallView } from './scene-ball.js';
import { careerSceneClubs, describeCareerActor, buildCareerSceneCrowd } from './career-scene-teams.js';
import { dressCareerPlayer } from './career-footballer.js';
import { createArchivedStarPlayback } from './archive-star-playback.js';
import { archivedNearbyOpponent, fitArchivedPortraitDuel } from './archive-star-camera.js';
import { aimSun, fitCanvas, releaseShowStage } from '../scenes/show-stage.js';
import { readStarSceneFrames } from '../../match/star-scene-format.js';

export async function openRecordedStarScene(canvas, recording, signal) {
  const frames = readStarSceneFrames(recording), match = recording.scene.match;
  const assets = await loadSimulationSceneAssets();
  if (signal.aborted) throw new Error('Archive cancelled.');
  const stage = createSimulationStage(canvas, assets);
  try {
    const controller = await prepareRecordedScene(stage, { frames, match, event: recording.event, signal });
    return { draw: controller.draw, dispose: () => releaseArchiveStage(stage) };
  } catch (error) {
    releaseArchiveStage(stage);
    throw error;
  }
}

async function prepareRecordedScene(stage, { frames, match, event, signal }) {
  const clubs = careerSceneClubs(match);
  buildCareerSceneCrowd(stage.stadium, match, clubs);
  const roster = stadiumActorPresentation(await loadCareerRosterModels(), player => describeCareerActor(player, match, clubs), dressCareerPlayer);
  const actors = createSimulationActors(stage.runtime, roster.describe, roster.dress);
  const ballView = createSimulationBallView(stage.ball, stage.shadow, { runtime: stage.runtime });
  const archive = createArchivedStarPlayback(stage, { frames, event, actors, ballView });
  for (let index = 0; index < frames.length; index++) {
    if (signal.aborted) throw new Error('Archive cancelled.');
    archive.record(index);
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  if (!archive.start()) throw new Error('Incomplete archive replay.');
  const opponentId = archivedNearbyOpponent(frames.find(frame => frame.tick === event.tick), event.playerId);
  return { draw: (fraction, mode) => drawArchive(stage, archive.replay, { fraction, mode, opponentId }) };
}

function drawArchive(stage, replay, { fraction, mode, opponentId }) {
  const aspect = fitCanvas(stage);
  if (replay.metadata.view !== mode) replay.selectCamera(mode, aspect);
  replay.seek(fraction, aspect);
  const star = stage.runtime.players.find(actor => actor.key === replay.metadata.key)?.model.position;
  const opponent = stage.runtime.players.find(actor => actor.id === opponentId)?.model.position;
  if (mode === 'broadcast') fitArchivedPortraitDuel(stage.camera, { star, opponent, ball: stage.ball.position, aspect });
  paintArchiveLook(stage, { star, time: replay.metadata.time });
  stage.shadow.position.x = stage.ball.position.x;
  stage.shadow.position.z = stage.ball.position.z;
  updateRosterDetail(stage);
  stage.outline.render(stage.scene, stage.camera);
}

function paintArchiveLook(stage, { star, time }) {
  const look = star ? star.clone().lerp(stage.ball.position, .35) : stage.ball.position;
  aimSun(stage, look);
  stage.stadium.crowdMat.uniforms.uTime.value = time;
  stage.stadium.flagMat.uniforms.uTime.value = time;
  stage.runtime.scaleOutlines(stage.camera, stage.renderer.domElement.width, stage.renderer.domElement.height);
}

function releaseArchiveStage(stage) {
  for (const actor of stage.runtime.players) releaseRosterGeometry(actor.body);
  releaseShowStage(stage);
}
