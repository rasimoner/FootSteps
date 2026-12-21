import { loadSimulationSceneAssets, createSimulationStage } from './scene-stage.js';
import { createSimulationActors } from './scene-actors.js';
import { createSimulationBallView } from './scene-ball.js';
import { careerSceneClubs, describeCareerActor, buildCareerSceneCrowd } from './career-scene-teams.js';
import { dressCareerPlayer } from './career-footballer.js';
import { createArchivedStarPlayback } from './archive-star-playback.js';
import { fitCanvas, releaseShowStage } from '../scenes/show-stage.js';
import { readStarSceneFrames } from '../../match/star-scene-format.js';

export async function openRecordedStarScene(canvas, recording, signal) {
  const frames = readStarSceneFrames(recording), match = recording.scene.match;
  const assets = await loadSimulationSceneAssets();
  if (signal.aborted) throw new Error('Archive cancelled.');
  const stage = createSimulationStage(canvas, assets);
  try {
    const controller = await prepareRecordedScene(stage, { frames, match, event: recording.event, signal });
    return { draw: controller.draw, dispose: () => releaseShowStage(stage) };
  } catch (error) {
    releaseShowStage(stage);
    throw error;
  }
}

async function prepareRecordedScene(stage, { frames, match, event, signal }) {
  const clubs = careerSceneClubs(match);
  buildCareerSceneCrowd(stage.stadium, match, clubs);
  const actors = createSimulationActors(stage.runtime, player => describeCareerActor(player, match, clubs), dressCareerPlayer);
  const ballView = createSimulationBallView(stage.ball, stage.shadow, { runtime: stage.runtime });
  const archive = createArchivedStarPlayback(stage, { frames, event, actors, ballView });
  for (let index = 0; index < frames.length; index++) {
    if (signal.aborted) throw new Error('Archive cancelled.');
    archive.record(index);
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  if (!archive.start()) throw new Error('Incomplete archive replay.');
  return { draw: (fraction, mode) => drawArchive(stage, archive.replay, { fraction, mode }) };
}

function drawArchive(stage, replay, { fraction, mode }) {
  const aspect = fitCanvas(stage);
  if (replay.metadata.view !== mode) replay.selectCamera(mode, aspect);
  replay.seek(fraction, aspect);
  stage.shadow.position.x = stage.ball.position.x;
  stage.shadow.position.z = stage.ball.position.z;
  stage.outline.render(stage.scene, stage.camera);
}
