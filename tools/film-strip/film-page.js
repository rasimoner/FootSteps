import { Vector3 } from 'three';
import { createSimulationActors } from '../../src/core/presentation/sim/scene-actors.js';
import { createSimulationBallView } from '../../src/core/presentation/sim/scene-ball.js';
import { careerSceneClubs, describeCareerActor } from '../../src/core/presentation/sim/career-scene-teams.js';
import { dressCareerPlayer } from '../../src/core/presentation/sim/career-footballer.js';
import { setCareer } from '../../src/core/state.js';
import { fresh } from '../../src/modes/manager/app.js';
import { sampleSimulationScene } from '../../src/core/presentation/sim/scene-frame.js';
import { createPlayMarks } from '../../src/core/presentation/sim/scene-play-marks.js';
import { createSimulationStage, drawScenePicture, loadSimulationSceneAssets } from '../../src/core/presentation/sim/scene-stage.js';
import { loadCareerRosterModels, stadiumActorPresentation } from '../../src/core/presentation/sim/stadium-pilot-adapter.js';

const PICTURE_SECONDS = 1 / 60, CHEST_METRES = 0.9, BALL = 'ball', VIEW_DEGREES = 32, JPEG_QUALITY = 0.9;

// Our own team's faces are looked up in the open career.
setCareer(fresh());

// Draws a recorded stretch as the game does and hands over a close picture for each of the wanted moments.
globalThis.drawFilm = async film => {
  const { stage, actors, showBall } = await openStage(film), { frames, times } = film, pictures = [], wanted = [...times];
  for (let time = frames[0].physicsTime; wanted.length && time <= frames.at(-1).physicsTime; time += PICTURE_SECONDS) {
    showBall(actors.apply(sampleAt(frames, time)));
    if (time < wanted[0]) continue;
    wanted.shift();
    pictures.push({ time, picture: takePicture(stage, film) });
  }
  return pictures;
};

async function openStage({ match, size }) {
  const stage = createSimulationStage(globalThis.document.querySelector('canvas'), await loadSimulationSceneAssets()), clubs = careerSceneClubs(match);
  const roster = stadiumActorPresentation(await loadCareerRosterModels(), player => describeCareerActor(player, match, clubs), dressCareerPlayer);
  const ballView = createSimulationBallView(stage.ball, stage.shadow, { runtime: stage.runtime });
  stage.renderer.setPixelRatio(1);
  // A slow machine may take its time: the pictures are not to get coarser for it.
  stage.guardResolution = () => {};
  stage.renderer.setSize(size.width, size.height, false);
  Object.assign(stage.camera, { aspect: size.width / size.height, fov: VIEW_DEGREES });
  stage.camera.updateProjectionMatrix();
  const marks = createPlayMarks(stage.scene, stage.stadium);
  return { stage, actors: createSimulationActors(stage.runtime, roster.describe, roster.dress), showBall: drawn => { ballView.apply(drawn); marks.observe(drawn); } };
}

function takePicture(stage, { ids, distance, height, angle }) {
  const look = ids.includes(BALL) ? stage.ball.position.clone() : middleOf(stage, ids).setY(CHEST_METRES);
  stage.camera.position.copy(look).add(new Vector3(Math.sin(angle) * distance, height, Math.cos(angle) * distance));
  stage.camera.lookAt(look);
  drawScenePicture(stage, look);
  return stage.renderer.domElement.toDataURL('image/jpeg', JPEG_QUALITY);
}

function sampleAt(frames, time) {
  const next = Math.max(1, frames.findIndex(({ physicsTime }) => physicsTime >= time)), [previousFrame, frame] = [frames[next - 1], frames[next]];
  return sampleSimulationScene({ previousFrame, frame, accumulatorSeconds: time - previousFrame.physicsTime });
}

function middleOf({ runtime }, ids) {
  const shown = runtime.players.filter(({ id, offPitch }) => !offPitch && ids.includes(id));
  return shown.reduce((sum, { model }) => sum.add(model.position), new Vector3()).divideScalar(shown.length);
}

globalThis.filmReady = true;
