import STARTING_SQUAD from '../../../data/squad.json';
import { prepareExperimentalOpening } from '../../engine/experimental-input.js';
import { poseOpeningCaptains } from './match-intro-handshake.js';
import { createMatchIntroPlayer, introAssetWait, introEligible } from './match-intro-player.js';
import { dressCareerPlayer } from './career-footballer.js';
import { createCareerFieldCamera } from './career-field-camera.js';
import { createCareerPad } from './career-pad.js';
import { createScenePause } from './scene-pause.js';
import { careerControl } from '../../match/team-control.js';
import { passesInARow } from '../../match/pass-streak.js';
import { animateCareerCrowd, observedSimulationGoal } from './scene-atmosphere.js';
import { createGoalCelebration } from './goal-celebration.js';
import { goalPlayerCamera, presentGoalBall } from './goal-celebration-shot.js';
import { goalCrowdShot } from './scene-goal-crowd.js';
import { M, S } from '../../state.js';
import { presentation } from '../registry.js';
import { changed } from '../../hooks.js';
import { pauseLive, resetLiveFrame, setMatchSpeed } from '../../engine/live-match.js';
import { loadSimulationSceneAssets, createSimulationStage, drawScenePicture } from './scene-stage.js';
import { createSimulationBallView } from './scene-ball.js';
import { createSimulationActors, forgetActorPose, paintSimulationBicycleStatus } from './scene-actors.js';
import { createSimulationCamera } from './scene-camera.js';
import { paintSimulationRadar } from './scene-radar.js';
import { careerSceneClubs, buildCareerSceneCrowd, describeCareerActor } from './career-scene-teams.js';
import { sampleSimulationScene, careerScenePicture } from './scene-frame.js';
import { fallbackSimulationView } from './view-status.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { simulationSceneStatus } from './scene-status.js';
import { paintSimulationHud, paintSceneLiveCaption } from './scene-hud.js';
import { createPlayMarks } from './scene-play-marks.js';
import { createSimulationReplayPanel } from './scene-replay-panel.js';
import { createStadiumAudio } from './stadium-audio.js';
import { releaseCareerActor } from './roster-model-detail.js';
import { loadLocalStadiumPilot, stadiumActorPresentation, stadiumPilotView, stadiumPortraitShot } from './stadium-pilot-adapter.js';
import './career-scene.css';

const surface = document.createElement('div');
surface.className = 'career3d sim-scene';
surface.dataset.simScene = '';
surface.innerHTML = `<canvas class=career3d-scene aria-label="Yeni motorun canlı 3D sahası"></canvas>
  <canvas class=career3d-radar width=200 height=130 aria-label="Gerçek konumların radarı"></canvas>
  <div class=sim-scene-tools><span class=sim-scene-score><b data-scene-home></b><strong data-scene-score></strong><b data-scene-away></b><time data-scene-clock></time></span><span class=sim-scene-actions><button type=button data-scene-audio>Ses kapalı</button><button type=button data-scene-full aria-label="Tam ekran">⤢</button></span></div>
  <div class=sim-scene-player hidden><b></b><span></span></div><span class=sim-scene-direction hidden></span>
  <div class=sim-scene-cameras role=group aria-label="Kamera"><button type=button data-scene-camera=auto aria-pressed=false>Otomatik</button><button type=button data-scene-camera=tv aria-pressed=true>Yayın</button><button type=button data-scene-camera=close aria-pressed=false>Yakın</button><button type=button data-scene-camera=stand aria-pressed=false>Tribün</button><button type=button data-scene-replay disabled>Tekrar</button></div>
  <div class=sim-scene-caption aria-live=polite></div><span data-scene-loading>3D saha hazırlanıyor…</span>
  <div class=sim-scene-controls><button type=button data-scene-speed=0.5>0,5×</button><button type=button data-scene-speed=1>1×</button><button type=button data-scene-speed=2>2×</button><button type=button data-scene-pause>Duraklat</button><button type=button data-scene-intervene>Müdahale</button><button type=button data-scene-flat>2D</button></div>`;
const canvas = surface.querySelector('.career3d-scene'), radar = surface.querySelector('.career3d-radar');
let stage, actors, broadcast, match, loading, clubs, stadiumPilot, lastPaint = null, fullscreen = false, failed = false;
let ballView;
let playMarks;
let replayPanel, celebration, opening;
const matchesWithOpening = new WeakSet();
const playerHalfBreaks = new WeakSet();
const pausePanels = new WeakMap();
let openingLoadTime;
let crowd = [], cameraMode = 'tv';
const stadiumAudio = createStadiumAudio(surface.querySelector('[data-scene-audio]'));
const fieldCamera = createCareerFieldCamera();
const lens = { x:0, z:0, time:Infinity, full:true };
const pad = createCareerPad(surface, () => {
  selectCamera('tv');
  setFullscreen(true);
});
const pauseMenu = createScenePause(surface, {
  enabled: () => sceneActive() && !opening?.active && !replayPanel?.active,
  clear: pad.clear,
  replay: () => replayPanel?.start(M.pause || M.finished, true),
  panel: openPausePanel,
});
let sceneWasSkipped = false;
let cameraAnimation = null;

function mount() {
  if (!M?.experimental || M.fieldView !== '3d') { leaveFullscreen(); return; }
  if (failed) { fallbackSimulationView(new Error('3D rendering unavailable')); return; }
  const host = document.querySelector('#sim-3d-host');
  if (!host && !fullscreen) { sceneWasSkipped = true; return; }
  if (!fullscreen) host.replaceChildren(surface);
  if (!stage) { loadCareerStage(); return; }
  if (!restorePlayerFullscreen(host)) paintCurrentFrame();
}

function restorePlayerFullscreen(host) {
  if (!host) return false;
  const afterHalf = playerHalfBreaks.delete(M), previousFullscreen = pausePanels.get(M);
  pausePanels.delete(M);
  if (!(previousFullscreen || (afterHalf && careerControl(M).manual)) || M.finished || M.requiredSubstitution) return false;
  setFullscreen(true);
  return true;
}

function openPausePanel(tab) {
  const wasFullscreen = fullscreen;
  if (fullscreen) setFullscreen(false, { keepPlayer: true });
  pausePanels.set(M, wasFullscreen);
  M.activeTab = tab;
  changed();
}

function leaveForScheduledPlan() {
  if (!fullscreen) return;
  setFullscreen(false, { keepPlayer: true });
  pausePanels.set(M, true);
  M.activeTab = 'details';
}

function returnFromPausePanel() {
  if (!M || !pausePanels.has(M)) return;
  M.activeTab = 'pitch';
  changed();
}

function loadCareerStage() {
  // Keep the scoreboard visible while the renderer and grass texture load.
  paintSimulationHud(surface, M.simulationPlayback.frame, { match: M, clubs: careerSceneClubs(M) });
  openingLoadTime ??= performance.now();
  loading ??= Promise.all([loadSimulationSceneAssets(), loadLocalStadiumPilot()]).then(([loaded, pilot]) => {
    stadiumPilot = pilot;
    pilot?.whenPicturesArrive?.(() => { if (M?.pause && !opening?.active) paintCurrentFrame(); });
    stage = createSimulationStage(canvas, loaded);
    playMarks = createPlayMarks(stage.scene, stage.stadium);
    opening = createMatchIntroPlayer(stage, surface, { cut: resetOpeningPose, draw: drawOpening, finish: finishOpening });
    paintCurrentFrame();
  }).catch(fail);
}

function paintCurrentFrame() {
  if (M?.experimental) paint(sampleSimulationScene(M.simulationPlayback, { immediate: M.pause || M.finished }));
}

function startSceneMatch() {
  stadiumAudio.stop();
  replayPanel?.dispose();
  for (const player of stage.runtime.players) {
    stage.scene.remove(player.model);
    releaseCareerActor(player.body);
  }
  for (const mesh of crowd) stage.scene.remove(mesh);
  stage.runtime.players.length = 0;
  match = M;
  clubs = careerSceneClubs(M);
  crowd = buildCareerSceneCrowd(stage.stadium, M, clubs);
  const roster = stadiumActorPresentation(stadiumPilot, player => describeCareerActor(player, M, clubs), dressCareerPlayer);
  actors = createSimulationActors(stage.runtime, roster.describe, roster.dress);
  ballView = createSimulationBallView(stage.ball, stage.shadow, { runtime: stage.runtime });
  resetFieldCamera();
  playMarks.reset();
  celebration = createGoalCelebration();
  replayPanel = createSimulationReplayPanel(stage, surface, {
    opened: clearSceneForReplay,
    drawn: playMarks.replay,
    closed: returnToMenu => { resetLiveFrame(); paintCurrentFrame(); if (returnToMenu) pauseMenu.reopen(); },
    name: id => M.simulationNames[id] ?? '',
  });
  lastPaint = null;
  sceneWasSkipped = false;
}

function resetFieldCamera() {
  fieldCamera.clear();
  lens.time = Infinity;
  broadcast = createSimulationCamera(stage.camera);
}

function clearSceneForReplay() {
  stadiumAudio.stop();
  pad.clear();
  surface.dataset.simCrowdCutaway = '';
  surface.dataset.simGoalCelebration = '';
}

function paint(frame) {
  if (!canPaintLiveScene()) { stadiumAudio.stop(); return; }
  try {
    if (match !== M) startSceneMatch();
    if (presentOpening(frame)) return;
    closeFullscreenAtBreak();
    if (skipSceneDrawing(frame)) { stadiumAudio.stop(); return; }
    refocusAfterSkippedScene();
    paintScene(frame);
    paintSimulationRadar(radar, frame, clubs);
    paintSceneLabels(frame);
    pad.draw(frame,stage.camera,fieldCamera.restartView === 'freeKick');
    recordSceneReplay(frame);
  } catch (error) { fail(error); }
}

function blocksOpeningLive() {
  if (opening?.active) return true;
  const frame = M?.simulationPlayback?.frame;
  if (stage || failed || !surface.isConnected || !frame || !introEligible(M, frame)) return false;
  return introAssetWait(performance.now(), openingLoadTime);
}

function presentOpening(frame) {
  if (opening.active) return true;
  if (matchesWithOpening.has(M) || !introEligible(M, frame)) return false;
  matchesWithOpening.add(M);
  stadiumAudio.stop();
  pad.clear();
  prepareExperimentalOpening(M);
  opening.start(sampleSimulationScene(M.simulationPlayback, { immediate: true }), openingTeams());
  return true;
}

function openingTeams() {
  const home = M.userHome ? clubs.user : clubs.opponent, away = M.userHome ? clubs.opponent : clubs.user;
  const captain = S?.v796?.captainId ?? S?.v71?.captainId ?? STARTING_SQUAD.captain;
  return { match: M, captain, clubs: { home, away } };
}

function resetOpeningPose() {
  for (const actor of stage.runtime.players) forgetActorPose(actor);
}

function finishOpening(redraw) {
  resetOpeningPose();
  lens.time = Infinity;
  broadcast.cut();
  lastPaint = null;
  resetLiveFrame();
  if (redraw) paintCurrentFrame();
}

function drawOpening(frame, { camera, beat, exterior }) {
  try {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    resizeScene(width, height);
    const look = fieldCamera.cut({ ...camera, position: camera.eye }, { camera:stage.camera, aspect:width / height, lens, broadcast });
    if (beat.name === 'exterior') stage.renderer.render(exterior, stage.camera);
    else drawOpeningInterior(frame, beat, look);
    surface.querySelector('[data-scene-loading]').hidden = true;
  } catch (error) { fail(error); }
}

function drawOpeningInterior(frame, beat, look) {
  actors.apply(frame);
  if (beat.name === 'handshake') poseOpeningCaptains(stage.runtime, frame.players, beat.progress);
  stage.ball.visible = stage.shadow.visible = beat.name === 'kickoff';
  if (stage.ball.visible) ballView.apply(frame);
  animateCareerCrowd(stage.stadium, frame, { userHome: M.userHome, score: [0, 0], showClock: frame.physicsTime });
  drawScenePicture(stage, look);
}

// The camera goes first: who is in its picture decides who is posed for it.
function paintScene(frame) {
  const show = M.speed <= 1 && !replayPanel.goalConsumed(frame) ? celebration.sample(frame) : null, look = aimSceneCamera(frame, show);
  paintSceneActors(frame, show);
  playMarks.observe(frame);
  updateStadium(frame);
  if (look) paintSceneGeometry(look);
}

function paintSceneActors(frame, show) {
  const drawn = actors.apply(careerScenePicture(frame, show), stage.camera);
  paintSimulationBicycleStatus(surface, stage.runtime);
  ballView.apply(drawn);
  presentGoalBall(show, stage);
  surface.dataset.simGoalCelebration = show?.kind ?? '';
}

function closeFullscreenAtBreak() {
  if (M.reason === 'half' && fullscreen && careerControl(M).manual) {
    playerHalfBreaks.add(M);
    setFullscreen(false, { keepPlayer: true });
  } else if (M.reason === 'half' || M.finished || M.requiredSubstitution) leaveFullscreen();
}

function recordSceneReplay(frame) {
  const paused = M.pause || M.finished;
  const showGoals = !paused && !M.requiredSubstitution && !M.skipExperimental && M.speed <= 1;
  replayPanel.record(frame, { paused, automatic: automaticReplayAllowed(frame), showGoals });
}

const stadiumShowClock = () => M.pause || M.finished ? undefined : performance.now() / 1000;

function updateStadium(frame) {
  const score = [M.hg, M.ag], showClock = stadiumShowClock();
  const response = animateCareerCrowd(stage.stadium, frame, { userHome: M.userHome, score, showClock, passes: passesInARow(M.simulation, careerControl(M).team) });
  const playing = !M.pause && !M.finished && !M.skipExperimental && M.speed <= 1
    && (frame.phase === 'playing' || frame.phase === 'goal' || frame.phase === 'restart' || frame.phase === 'kickoff' || !frame.phase);
  stadiumAudio.observe(frame, { response, playing, userHome: M.userHome, score });
}

function automaticReplayAllowed(frame) {
  return !careerControl(M).manual && !M.pause && !M.finished && !M.skipExperimental && !M.requiredSubstitution && !frame.ball.restart && !observedSimulationGoal(frame);
}

function canPaintLiveScene() { return sceneActive() && !replayPanel?.active; }

function sceneActive() { return !!stage && !failed && surface.isConnected && M?.experimental && M.fieldView === '3d'; }

function skipSceneDrawing(frame) {
  if (!M.skipExperimental || M.pause || M.finished) return false;
  sceneWasSkipped = true;
  replayPanel.hideCelebrationSkip();
  surface.dataset.simCrowdCutaway = '';
  surface.dataset.simGoalCelebration = '';
  paintSceneLabels(frame);
  return true;
}

function refocusAfterSkippedScene() {
  if (!sceneWasSkipped) return;
  lens.time = Infinity;
  broadcast = createSimulationCamera(stage.camera);
  lastPaint = null;
  sceneWasSkipped = false;
}

// Says where the camera looks, if there is a canvas to fill.
function aimSceneCamera(frame, show) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return null;
  const now = performance.now(), seconds = lastPaint == null ? 0 : Math.min(SIM_VIEW_DATA.camera.maximumFrameSeconds, (now - lastPaint) / 1000);
  lastPaint = now;
  resizeScene(width, height);
  return updateView(frame, show, { seconds, aspect: width / height });
}

function paintSceneGeometry(look) {
  surface.dataset.simCameraMode = cameraMode;
  surface.dataset.simRestartView = fieldCamera.restartView;
  surface.dataset.simCrowdTime = String(stage.stadium.flagMat.uniforms.uTime.value);
  surface.dataset.simCameraFov = stage.camera.fov.toFixed(3);
  surface.dataset.simBallRotation = stage.ball.quaternion.toArray().map(value => value.toFixed(5)).join(',');
  drawScenePicture(stage, look);
  surface.querySelector('[data-scene-loading]').hidden = true;
}

function updateView(frame, show, { seconds, aspect }) {
  const crowdShot = replayPanel.goalConsumed(frame) ? null : goalCrowdShot(frame,
    { userHome: M.userHome, aspect, afterPlayerShot: celebration.hasShot(frame) });
  surface.dataset.simCrowdCutaway = crowdShot?.side ?? '';
  const view = { camera:stage.camera, aspect, lens, broadcast, seconds, tvLook:stage.ball.position, mode:cameraMode, freeKickAim:pad.freeKickAim() };
  const pilotView = stadiumPilotView();
  if (pilotView === 'tv') return fieldCamera.update(frame, careerControl(M), { ...view, mode: 'tv' });
  if (pilotView === 'portrait' && show) return fieldCamera.cut(stadiumPortraitShot(show, aspect), view);
  if (show || crowdShot) return fieldCamera.cut(show ? goalPlayerCamera(show, aspect) : crowdShot, view);
  return fieldCamera.update(frame, careerControl(M), view);
}

function resizeScene(width, height) {
  if (stage.width === width && stage.height === height) return;
  stage.renderer.setSize(width, height, false);
  Object.assign(stage, { width, height });
}

function paintSceneLabels(frame) {
  const status = simulationSceneStatus(frame);
  surface.classList.toggle('sim-preparing', status.preparing);
  surface.dataset.simTick = String(frame.tick);
  surface.dataset.simPhysicsTime = String(frame.physicsTime);
  surface.dataset.simMatchTime = String(frame.matchTime);
  surface.dataset.simPlayers = String(frame.players.length);
  paintSimulationHud(surface, frame, { match: M, clubs });
  paintSceneLiveCaption(surface, frame, { match: M, fullscreen });
  pauseMenu.paint();
}

function setFullscreen(value, { keepPlayer = false } = {}) {
  if (!value && keepPlayer) pad.clear();
  else if (!value) pad.release();
  fullscreen = value;
  surface.classList.toggle('sim-scene-full', value);
  document.documentElement.classList.toggle('sim-scene-lock', value);
  if (value) document.body.append(surface);
  else { surface.remove(); mount(); }
  paintCurrentFrame();
}

function leaveFullscreen() { if (fullscreen) setFullscreen(false); }
function fail(error) { opening?.stop(false); stadiumAudio.stop(); failed = true; leaveFullscreen(); fallbackSimulationView(error); }

function selectCamera(mode) {
  cameraMode = mode;
  for (const control of surface.querySelectorAll('[data-scene-camera]')) {
    control.setAttribute('aria-pressed', String(control.dataset.sceneCamera === mode));
  }
}

function sceneControl(event) {
  const button = event.target.closest('button');
  if (!button || !M?.experimental) return;
  if (button.dataset.sceneCamera) {
    selectCamera(button.dataset.sceneCamera);
    paintCurrentFrame();
    easePausedCamera();
  }
  else if (button.hasAttribute('data-scene-full')) setFullscreen(!fullscreen);
  else if (button.dataset.sceneSpeed) setMatchSpeed(Number(button.dataset.sceneSpeed));
  else handleSceneControl(button);
}

function easePausedCamera() {
  if (!M.pause || !sceneActive()) return;
  if (cameraAnimation != null) cancelAnimationFrame(cameraAnimation);
  const until = performance.now() + SIM_VIEW_DATA.camera.modeTransitionSeconds * 1000;
  surface.dataset.simCameraSettling = 'true';
  const draw = () => {
    if (!M.pause || !sceneActive() || performance.now() >= until) {
      cameraAnimation = null;
      surface.dataset.simCameraSettling = 'false';
      return;
    }
    paintCurrentFrame();
    cameraAnimation = requestAnimationFrame(draw);
  };
  cameraAnimation = requestAnimationFrame(draw);
}

function handleSceneControl(button) {
  if (button.hasAttribute('data-scene-replay')) replayPanel?.start(M.pause || M.finished);
  else if (button.hasAttribute('data-scene-pause')) pauseMenu.toggle();
  else if (button.hasAttribute('data-scene-intervene')) { leaveFullscreen(); pauseLive(); }
  else if (button.hasAttribute('data-scene-flat')) { M.fieldView = '2d'; leaveFullscreen(); changed(); }
}

surface.addEventListener('click', sceneControl);
canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); fail(new Error('WebGL context lost')); });
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || pauseMenu.open) return;
  if (opening?.active) opening.stop();
  else leaveFullscreen();
});
globalThis.addEventListener('resize', paintCurrentFrame);
function detach() {
  pauseMenu.close();
  opening?.stop(false);
  stadiumAudio.stop();
  if (replayPanel?.active) replayPanel.stop();
  replayPanel?.hideCelebrationSkip();
  if (M?.experimental && (M.fieldView !== '3d' || M.activeTab !== 'pitch')) sceneWasSkipped = true;
  if (!fullscreen) surface.remove();
}

function pauseFromMatchControls() {
  if (!sceneActive()) return false;
  pauseMenu.toggle();
  return true;
}

presentation.simulation3d = { mount, paint, detach, pauseFromMatchControls, returnFromPausePanel,
  leaveForScheduledPlan, blocksLive: blocksOpeningLive, get fullscreen() { return fullscreen; }, get replaying() { return !!replayPanel?.active; },
  get celebrating() { return Boolean(opening?.active || surface.dataset.simGoalCelebration || surface.dataset.simCrowdCutaway); } };
mount();
