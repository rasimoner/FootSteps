const test = require('node:test');
const assert = require('node:assert/strict');
const { Vector3 } = require('three');
const { recordBreakaway, recordTurnRound } = require('../tools/turn-report/breakaway.cjs');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { bundleModules } = require('./support/simulation-scene.cjs');

/* The view plans his touches along the way he is going to run, so it has to know that way as the motor does: also while he
   brakes, turns round and sets off again. */
const loaded = Promise.all([bundleModules(['scene-carrier-path.js']), loadStrikeGame()]), RUN = { pace: 'sprint', runSeconds: 1.2 }, SOON = [0.2, 0.4, 0.8], FARTHEST_OFF_METRES = 0.2;
const RUNS = {
  'sets off the other way from a stand': () => recordBreakaway('turn-with-ball', { ...RUN, restSeconds: 1.3, direction: 6 }),
  'turns round at a run': () => recordTurnRound('run-stop-turn', { ...RUN, firstSeconds: 1.2, direction: 0, turned: 4 }),
  'turns aside at a run': () => recordTurnRound('shoulder-to-shoulder', { ...RUN, firstSeconds: 1.2, direction: 2, turned: 2 }),
};

for (const [name, record] of Object.entries(RUNS)) test(`the view knows where he gets to who ${name}`, async () => {
  const [{ carrierPath }, { sampleSimulationScene }] = await loaded, { frames, carrierId, setsOffAt } = record();
  const pictureAt = time => { const next = frames.findIndex(({ physicsTime }) => physicsTime > time), previousFrame = frames[next - 1]; return sampleSimulationScene({ previousFrame, frame: frames[next], accumulatorSeconds: time - previousFrame.physicsTime }); };
  const start = setsOffAt + 0.05, picture = pictureAt(start), him = picture.players.find(({ id }) => id === carrierId), ball = new Vector3().copy(picture.ball.position);
  const path = carrierPath({ heading: him.facing, model: { scale: { y: 1 } } }, him, { course: picture.ball.course, motorBall: ball, ball: { position: ball, velocity: new Vector3() } });
  for (const after of SOON) {
    const { position: { x, z } } = pictureAt(start + after).players.find(({ id }) => id === carrierId), off = path.positionAt(after).distanceTo(new Vector3(x, 0, z));
    assert.ok(off < FARTHEST_OFF_METRES, `${off.toFixed(2)} m off after ${after} s`);
  }
});
