/* A corner of the user's own as he sees it on his phone. The match itself plays it from a scene of the preview page, and it is looked at through the game's own
   camera thirty times a second. The same corner turned half round comes from the other flag with the attack the other way. */
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./game.cjs');
const { clock, pitch } = require('../../src/data/match-sim.json');

const SAVES = path.join(__dirname, '../../tools/preview/page/saves'), PICTURES_PER_STEP = 3, PER_SECOND = 30, LONGEST_STEPS = 90, SERVED_AT_STEP = 6, AFTER_TOUCH_SECONDS = 2.2, NEW_MAN_STEPS = 2;
// Where the page has its buttons while the ball is in play, in pixels: as [left, top, width, height], and the round ones as [left, top, diameter].
const SCREENS = {
  upright: { width: 390, height: 808, boxes: [[150.8, 8, 76.7, 40], [231.5, 8, 106.5, 40], [342, 8, 40, 40], [156, 762, 78, 40]], rounds: [[27.3, 616.1, 111.1], [236.2, 606.4, 57], [306.9, 591.5, 57], [222.5, 670.2, 57], [297.2, 660.5, 66.7]] },
  sideways: { width: 844, height: 354, boxes: [[569.7, 8, 76.7, 40], [650.5, 8, 141.5, 40], [796, 8, 40, 40], [383, 308, 78, 40]], rounds: [[59.1, 193.8, 131.2], [636.8, 182.4, 67.3], [720.2, 164.9, 67.3], [620.7, 257.7, 67.3], [708.8, 246.3, 78.7]] },
};

function opened(scene) {
  const { api } = loadGame({ quiet: true, storage: new Map([['msv4', fs.readFileSync(path.join(SAVES, `${scene}.json`), 'utf8')]]) });
  api.resumeLive();
  api.setCareerControl(api.M, true);
  return api;
}

// He serves it to the middle or, with his thumb held `outward`, away from the goal, and if `tapAt` is given he asks for a shot so many seconds after the kick.
function playOwnCorner(scene, { tapAt = Infinity, outward = 0 } = {}) {
  const api = opened(scene), control = api.careerControl(api.M), { simulation } = control, { side, takerId } = flagOf(simulation), moments = [], times = { kickedAt: Infinity, touchedAt: Infinity };
  for (let step = 0; step < LONGEST_STEPS && simulation.time < times.touchedAt + AFTER_TOUCH_SECONDS; step++) {
    const isTap = Math.round((simulation.time - times.kickedAt - tapAt) / clock.stepSeconds) === 0;
    api.stepDerby(control, { x: -control.team.direction * outward, y: 0, ...(step === SERVED_AT_STEP ? { action: 'pass', power: .5 } : {}), ...(isTap ? { tapped: { action: 'shot', count: 1, secondsAgo: 0 } } : {}) });
    noteTimes(times, simulation, takerId);
    const { waiting, selectedId, defending } = control;
    moments.push({ frame: api.captureSimulationFrame(simulation), control: { manual: true, team: { id: 'user' }, waiting, selectedId, defending } });
  }
  return { touchedAt: times.touchedAt, direction: control.team.direction, side, pictures: picturesBetween(moments, api) };
}

const flagOf = ({ ball: { restart: { takerId, position } } }) => ({ takerId, side: Math.sign(position.y) });

function noteTimes(times, { time, ball: { restart, lastTouchId } }, takerId) {
  if (restart) return;
  times.kickedAt = Math.min(times.kickedAt, time);
  if (lastTouchId !== takerId) times.touchedAt = Math.min(times.touchedAt, time);
}

// The phone draws more often than the match steps. `isNewMan`: the match has only just handed him this one.
function picturesBetween(moments, { sampleSimulationScene }) {
  return moments.slice(1).flatMap(({ frame, control }, index) => Array.from({ length: PICTURES_PER_STEP }, (_, part) => ({ control, isNewMan: moments.slice(Math.max(0, index + 1 - NEW_MAN_STEPS), index + 1).some(before => before.control.selectedId !== control.selectedId),
    frame: sampleSimulationScene({ previousFrame: moments[index].frame, frame, accumulatorSeconds: part / PER_SECOND }) })));
}

const turnedPoint = ({ x, y, z, ...rest }) => ({ ...rest, x: -x, ...(z == null ? { y: -y } : { y, z: -z }) });
function turnedFrame(frame) {
  const turned = ({ position, velocity, ...rest }) => ({ ...rest, position: turnedPoint(position), velocity: turnedPoint(velocity) }), { restart } = frame.ball;
  return { ...frame, players: frame.players.map(player => ({ ...turned(player), direction: -player.direction })), ball: { ...turned(frame.ball), restart: restart && { ...restart, position: turnedPoint(restart.position) } } };
}
const halfRound = film => ({ ...film, direction: -film.direction, side: -film.side, pictures: film.pictures.map(({ frame, ...rest }) => ({ ...rest, frame: turnedFrame(frame) })) });

/* What is on the screen in every picture: whether the ball, the man he controls and the goal are seen, whether the ball or the man stands under a button, and how
   fast the camera turns and moves. */
function watch({ pictures, direction, touchedAt }, { createCareerFieldCamera, createSimulationCamera }, { screen, mode, three: { PerspectiveCamera, Vector3, Quaternion, MathUtils } }) {
  const { width, height } = SCREENS[screen], aspect = width / height, camera = new PerspectiveCamera(40, aspect, .1, 400), field = createCareerFieldCamera(), seconds = 1 / PER_SECOND;
  const view = { camera, aspect, seconds, mode, lens: { x: 0, z: 0, time: Infinity, full: true }, broadcast: createSimulationCamera(camera), tvLook: new Vector3(), freeKickAim: 0 };
  const onScreen = (x, y, z) => { const point = new Vector3(x, y, z).project(camera); return { x: (1 + point.x) / 2 * width, y: (1 - point.y) / 2 * height, isSeen: Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && point.z < 1 }; };
  const isSeen = points => points.every(point => point.isSeen), turn = new Quaternion(), place = new Vector3();
  return pictures.filter(({ frame }) => frame.phase !== 'goal').map(({ frame, control, isNewMan }, index) => {
    turn.copy(camera.quaternion);
    place.copy(camera.position);
    field.update(frame, control, view);
    camera.updateMatrixWorld(true);
    const { position, restart, shot } = frame.ball, { x, z } = frame.players.find(({ id }) => id === control.selectedId).position, time = frame.physicsTime;
    const ball = [onScreen(position.x, position.y, position.z)], man = [.05, 1, 1.85].map(up => onScreen(x, up, z)), posts = [-1, 1].map(side => onScreen(direction * pitch.length / 2, 1.2, side * pitch.goalWidth / 2));
    return { view: field.restartView, isNewMan, isInTheAir: !restart && time < touchedAt, isAfterTouch: !restart && time >= touchedAt, untilTouch: touchedAt - time, isHisShot: shot?.teamId === 'user' && !shot.saved,
      isBallSeen: isSeen(ball), isManSeen: isSeen(man), isGoalSeen: isSeen(posts), isUnderButton: [...ball, ...man].some(point => isCovered(point, SCREENS[screen])),
      turnedPerSecond: index ? MathUtils.radToDeg(turn.angleTo(camera.quaternion)) / seconds : 0, metresMoved: index ? place.distanceTo(camera.position) : 0 };
  });
}

const isCovered = ({ x, y }, { boxes, rounds }) => boxes.some(([left, top, width, height]) => x > left && x < left + width && y > top && y < top + height)
  || rounds.some(([left, top, diameter]) => Math.hypot(x - left - diameter / 2, y - top - diameter / 2) < diameter / 2);

module.exports = { playOwnCorner, halfRound, watch, SCREENS };
