import { Vector3 } from 'three';
import { createSimulationActors } from '../../src/core/presentation/sim/scene-actors.js';
import { createSimulationBallView } from '../../src/core/presentation/sim/scene-ball.js';
import { careerSceneClubs, describeCareerActor } from '../../src/core/presentation/sim/career-scene-teams.js';
import { dressCareerPlayer } from '../../src/core/presentation/sim/career-footballer.js';
import { setCareer } from '../../src/core/state.js';
import { fresh } from '../../src/modes/manager/app.js';
import { sampleSimulationScene } from '../../src/core/presentation/sim/scene-frame.js';
import { createPlayMarks } from '../../src/core/presentation/sim/scene-play-marks.js';
import { createSimulationReplay } from '../../src/core/presentation/sim/scene-replay.js';
import { createSimulationStage, drawScenePicture, loadSimulationSceneAssets } from '../../src/core/presentation/sim/scene-stage.js';
import { loadCareerRosterModels, stadiumActorPresentation } from '../../src/core/presentation/sim/stadium-pilot-adapter.js';

const PICTURE_SECONDS = 1 / 60, CHEST_METRES = 0.9, BALL = 'ball', VIEW_DEGREES = 32, JPEG_QUALITY = 0.9;

// Our own team's faces are looked up in the open career.
setCareer(fresh());

// Draws a recorded stretch as the game does and hands over a close picture for each of the wanted moments.
globalThis.drawFilm = async film => {
  const opened = await openStage(film);
  return film.goalAt ? drawReplay(opened, film) : drawLive(opened, film);
};

function drawLive({ stage, drawAt }, film) {
  const { frames, times } = film, pictures = [], wanted = [...times];
  for (const time of pictureTimes(frames, frames.at(-1).physicsTime)) {
    if (!wanted.length) break;
    drawAt(time);
    if (time < wanted[0]) continue;
    wanted.shift();
    pictures.push({ time, picture: takePicture(stage, film) });
  }
  return pictures;
}

// The same moments as the replay of the goal shows them.
function drawReplay({ stage, drawAt }, film) {
  const { frames, times, goalAt } = film, replay = createSimulationReplay(stage.runtime, stage.ball, stage.camera);
  for (const time of pictureTimes(frames, goalAt + PICTURE_SECONDS)) replay.record(drawAt(time));
  const [{ key, id }] = stage.runtime.players;
  if (!replay.start({ type: 'goal', eventTime: goalAt, key, fromId: id, direction: 1 })) throw new Error('the goal is not in the recorded stretch');
  const { start, end } = replay.metadata;
  return times.map(time => {
    replay.seek((time - start) / (end - start), stage.camera.aspect);
    return { time, picture: takePicture(stage, film) };
  });
}

function* pictureTimes([{ physicsTime }], last) {
  for (let time = physicsTime; time <= last; time += PICTURE_SECONDS) yield time;
}

async function openStage(film) {
  const { match, size } = film;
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
  const actors = createSimulationActors(stage.runtime, roster.describe, roster.dress);
  return { stage, drawAt: time => {
    const sample = sampleAt(film.frames, time), drawn = actors.apply(sample);
    ballView.apply(drawn);
    marks.observe(drawn);
    return sample;
  } };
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
