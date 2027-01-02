const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./game.cjs');
const { plain } = require('./lab.cjs');
const { fakeElement, fakePage, onPage } = require('./fake-page.cjs');
const { shootsAt } = require('./preview-scenes.cjs');
const { sceneFixture } = require('./simulation-scene.cjs');
const { clock: { stepSeconds } } = require('../../src/data/match-sim.json');

/* A goal and everything that is shown after it, on a page without a screen. */
const SAVE = path.join(__dirname, '../../tools/preview/page/saves/curled-shot.json'), LANDSCAPE = { width: 844, height: 390 }, PICTURES_A_STEP = 6, PICTURE_SHARE = 0.9;
let played = null;

// The first scene of the preview page: the user's man curls it round the keeper.
function playGoal() {
  const { api } = loadGame({ quiet: true, storage: new Map([['msv4', fs.readFileSync(SAVE, 'utf8')]]) }), { simulation } = api.M, keep = () => plain(api.captureSimulationFrame(simulation)), frames = [keep()];
  const watched = { ...api, stepDerby: (...input) => { api.stepDerby(...input); frames.push(keep()); } };
  assert.equal(shootsAt(watched, { metresToTheRight: -3, afterSeconds: 1.5, power: 0.3, kind: 'placed' }), 'goal');
  return { frames, events: plain(simulation.events), names: plain(api.M.simulationNames) };
}

// The same goal with every man and everything he has done on other sides: `sides` says which team becomes which.
const withSides = (value, sides) => JSON.parse(JSON.stringify(value), (key, held) => key === 'teamId' ? sides[held] ?? held : held);

/* `ours` is whether the user's team has scored, `manual` whether he plays himself, `size` the screen and `picturesPerSecond`
   how many pictures it shows. */
async function goalShowFixture({ ours = true, manual = true, ...screen } = {}) {
  const goal = played ??= playGoal();
  return openGoalShow(ours ? goal : withSides(goal, { user: 'opponent', opponent: 'user' }), { manual, ...screen });
}

/* The show of a goal that has been played. `frames` are the states of the match up to the one the ball is in, `events` its log and `names`
   what everybody is called. Gives the show, the match it reads and all it has told the scene. */
async function openGoalShow({ frames, events, names = {} }, { manual = false, size = LANDSCAPE, sizeOf, picturesPerSecond } = {}) {
  const { actors, runtime, THREE, api: view } = await sceneFixture({ sizeOf }), page = fakePage({ picturesPerSecond }), surface = Object.assign(fakeElement('section'), { dataset: {} }), told = { painted: [], replayed: [], finished: 0, failures: [] };
  const match = matchAt(frames, { events, names }), stage = { runtime, ball: new THREE.Object3D(), shadow: new THREE.Object3D(), camera: new THREE.PerspectiveCamera(), ...size, renderer: { domElement: { clientWidth: size.width, clientHeight: size.height } } };
  const reel = view.createReplay({ frames: 360, minDt: 0.015 }), source = { S: runtime.S, players: runtime.players, ball: { p: stage.ball.position } };
  const draw = (frame, shot = null) => { actors.apply(view.careerScenePicture(frame, shot)); stage.ball.position.copy(frame.ball.position); view.presentGoalBall(shot, stage); };
  const keep = frame => { reel.record(source, stage.ball); show.watch(match, frame); };
  const scene = { reel, prepare: time => told.replayed.push(time), finish: () => told.finished++, fail: error => told.failures.push(error), isBusy: () => false,
    paint(frame, { shot, isKept }) { draw(frame, shot); told.painted.push({ frame, shot, isKept, part: show.timeline.part }); if (isKept) keep(frame); } };
  const show = await onPage(page, () => view.createGoalShow(stage, surface, scene));
  show.picture = { draw: pose => { told.pose = pose; }, close() {} };
  view.careerControl(match).manual = manual;
  frames.slice(1, -1).forEach((frame, index) => {
    for (let part = 1; part <= PICTURES_A_STEP; part++) { const picture = view.sampleSimulationScene({ frame, previousFrame: frames[index], accumulatorSeconds: part / PICTURES_A_STEP * stepSeconds }); draw(picture); keep(picture); }
  });
  return { page, surface, match, show, told, stage, view, THREE, onPage: work => onPage(page, work), pad: button => surface.querySelector(`[data-pad=${button}]`) };
}

// As much of a career match as the show reads, at the moment the picture has come to the goal.
function matchAt(frames, { events, names }) {
  const [previousFrame, frame] = frames.slice(-2), players = frame.players.filter(({ teamId }) => teamId === 'user');
  return { simulation: { events, teams: [{ id: 'user', players }], ball: frame.ball }, simulationPlayback: { frame, previousFrame, accumulatorSeconds: stepSeconds * PICTURE_SHARE }, simulationNames: names,
    simulationRosterRevision: 1, userHome: true, speed: 1, pause: false, finished: false, skipExperimental: false, requiredSubstitution: null };
}

module.exports = { goalShowFixture, openGoalShow, withSides };
