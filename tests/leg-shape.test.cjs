const test = require('node:test');
const assert = require('node:assert/strict');
const { SRC, locate } = require('./support/game.cjs');
const { bundleModules, sceneFixture } = require('./support/simulation-scene.cjs');
const { readLegSurface } = require('../tools/ball-report/leg-surface.cjs');
const { ball: { radius } } = require('../src/data/match-sim.json');

/* The view asks four rounded blocks and two bars how far the ball is from a leg. They have to lie where the boot of the mesh
   does, or the ball turns beside it or inside it. */
const FARTHEST_OFF = 0.009, NEAR = 0.03, AROUND = 24, SIDES = ['Left', 'Right'], SOLE = 0.022, PITCHES = { 'flat on the grass': 0, 'with the heel up': 0.25 };
const PLACES = [0, -0.08].flatMap(along => [0.14, 0.16].map(distance => ({ along, distance })));

// Balls on the grass all round a boot, near enough to matter.
function ballsAround({ toe }, { Vector3 }) {
  return Array.from({ length: AROUND }, (_, index) => 2 * Math.PI * index / AROUND)
    .flatMap(angle => PLACES.map(({ along, distance }) => toe.clone().add(new Vector3(Math.sin(angle) * distance, radius - SOLE, along + Math.cos(angle) * distance))));
}

for (const [how, pitch] of Object.entries(PITCHES)) test(`a boot ${how} is where the mesh has it, for a ball beside it`, async () => {
  const { ballGap, drawnLeg } = await bundleModules(['scene-leg-shape.js']), { api, runtime, THREE } = await sceneFixture(), surfaceOf = await readLegSurface({ SRC, locate }), across = new THREE.Vector3(1, 0, 0);
  const actor = runtime.addPlayer({ key: '1', id: 1, no: 1, kit: api.simulationSceneKit({ primaryColor: '#334455', secondaryColor: '#ffeedd' }, { number: 1 }) });
  for (const side of SIDES) {
    actor.bones[`${side}Foot`].quaternion.setFromAxisAngle(across, pitch);
    actor.bones[`${side}ToeBase`].quaternion.setFromAxisAngle(across, -pitch);
  }
  actor.model.updateMatrixWorld(true);
  const off = SIDES.flatMap(side => {
    const leg = drawnLeg(actor, side), gaps = ballsAround(leg, THREE).map(ball => ({ ball, gap: surfaceOf(actor, side, ball) - radius }));
    return gaps.filter(({ gap }) => Math.abs(gap) < NEAR).map(({ ball, gap }) => Math.abs(ballGap(leg, ball).gap - gap));
  });
  assert.ok(off.length > 40, `${off.length} places beside the boots`);
  assert.ok(Math.max(...off) < FARTHEST_OFF, `the boot is up to ${(1000 * Math.max(...off)).toFixed(0)} mm off`);
});
