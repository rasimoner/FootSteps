const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');

const STEP_SECONDS = 0.1, DIRECTIONS = 8, SAVES = path.join(__dirname, '../preview/page/saves');
const PACES = { walk: { strength: 0.4 }, jog: { strength: 1 }, sprint: { strength: 1, run: true } };

/* The user's man with the ball, in a save of the preview page: the stick at rest for a while, or held one way at first, and
   then in one of eight directions for `runSeconds`. The turn is told from where the ball lies, or from the way he ran. */
function recordBreakaway(save, { restSeconds, direction, pace, runSeconds }) {
  const drive = openSave(save), radians = radiansOf(direction);
  drive.hold(restSeconds, { x: 0, y: 0 });
  const turn = turnBetween(bearingOfBall(drive), radians);
  return { ...runOff(drive, { stick: stickTo(radians, pace), runSeconds }), course: radians, turn };
}

function recordTurnRound(save, { firstSeconds, direction, turned, pace, runSeconds }) {
  const drive = openSave(save);
  drive.hold(firstSeconds, stickTo(radiansOf(direction), pace));
  const hasIt = bearingOfBall(drive) != null;
  return { ...runOff(drive, { stick: stickTo(radiansOf(direction + turned), pace), runSeconds }), course: radiansOf(direction + turned), turn: hasIt ? turnBetween(0, radiansOf(turned)) : null };
}

const radiansOf = direction => direction * 2 * Math.PI / DIRECTIONS;

function stickTo(radians, pace) {
  const { strength, run = false } = PACES[pace];
  return { x: Math.cos(radians) * strength, y: Math.sin(radians) * strength, run };
}

function runOff(drive, { stick, runSeconds }) {
  const setsOffAt = drive.simulation.time;
  drive.hold(runSeconds, stick);
  return { frames: drive.frames, carrierId: drive.carrierId, setsOffAt };
}

function openSave(save) {
  const { api } = loadGame({ quiet: true, storage: new Map([['msv4', fs.readFileSync(path.join(SAVES, `${save}.json`), 'utf8')]]) });
  api.resumeLive();
  api.setCareerControl(api.M, true);
  const { simulation } = api.M, control = api.careerControl(api.M), frames = [], keep = () => frames.push(structuredClone(api.captureSimulationFrame(simulation)));
  keep();
  return { simulation, frames, carrierId: simulation.ball.ownerId, hold(seconds, stick) { for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) { api.stepDerby(control, stick); keep(); } } };
}

// Where the ball lies for him, or nothing if he has lost it already.
function bearingOfBall({ simulation: { ball, teams }, carrierId }) {
  if ((ball.ownerId ?? ball.carry?.playerId) !== carrierId) return null;
  const { position } = teams.flatMap(({ players }) => players).find(({ id }) => id === carrierId);
  return Math.atan2(ball.position.y - position.y, ball.position.x - position.x);
}

const turnBetween = (from, to) => from == null ? null : Math.abs(Math.atan2(Math.sin(to - from), Math.cos(to - from)));

module.exports = { recordBreakaway, recordTurnRound, DIRECTIONS };
