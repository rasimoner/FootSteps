const test = require('node:test');
const assert = require('node:assert/strict');
const { airSkillCareer, stepAirSkillCareer } = require('./support/air-skill-career.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { plain } = require('./support/lab.cjs');
const { SRC, locate } = require('./support/game.cjs');
const { readLegSurface } = require('../tools/ball-report/leg-surface.cjs');
const { ball: { radius } } = require('../src/data/match-sim.json');

// The ball comes down close to him at the height of his hip, where no foot gets to: he takes it with his thigh, his knee or
// his shin, wherever in his stride that is.
const MOST_METRES = 0.045, THIGH_TOP = 0.85;

for (const direction of [-1, 1]) test(`juggle running recovery has a leg at the real ball, ${direction}`, async () => {
  const f = airSkillCareer({ kind: 'juggle', direction, distance: 2.5 });
  const { api, owner, simulation } = f;
  const scene = await sceneFixture();
  api.resumeLive();
  let previous = plain(api.captureSimulationFrame(simulation));
  for (let tick = 0; tick < 26; tick++) {
    stepAirSkillCareer(f, tick);
    const current = plain(api.captureSimulationFrame(simulation));
    const touch = simulation.events.find(event => event.type === 'firstTouch' && event.toId === owner.id && event.time > 1);
    const time = touch?.time ?? current.physicsTime;
    const frame = api.sampleSimulationScene({ frame: current, previousFrame: previous, accumulatorSeconds: time - previous.physicsTime });
    scene.actors.apply(api.careerScenePicture(frame, null));
    if (touch) {
      const actor = scene.runtime.players.find(item => item.id === owner.id);
      const surfaceOf = await readLegSurface({ SRC, locate, highest: THIGH_TOP }), gap = Math.min(...['Left', 'Right'].map(side => surfaceOf(actor, side, frame.ball.position) - radius));
      assert.ok(Math.abs(gap) < MOST_METRES, `his leg is ${gap.toFixed(3)} m off the ball`);
      return;
    }
    previous = current;
  }
  assert.fail('real recovery missing');
});
