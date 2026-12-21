const test = require('node:test');
const assert = require('node:assert/strict');
const { airSkillCareer, stepAirSkillCareer } = require('./support/air-skill-career.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');
const { plain } = require('./support/lab.cjs');

for (const direction of [-1, 1]) test(`juggle running recovery renders a foot at the real ball, ${direction}`, async () => {
  const f = airSkillCareer({ kind: 'juggle', direction });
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
      const ball = new scene.THREE.Vector3().copy(frame.ball.position);
      const gap = Math.min(...['Left', 'Right'].map(side => actor.bones[side+'ToeBase'].getWorldPosition(new scene.THREE.Vector3()).distanceTo(ball)));
      assert.ok(gap < .25, `running boot-to-ball gap was ${gap.toFixed(3)}m`);
      return;
    }
    previous = current;
  }
  assert.fail('real recovery missing');
});
