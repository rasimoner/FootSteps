const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { SRC, locate } = require('./support/game.cjs');
const { openView, samplesOf } = require('../tools/foot-report/drawn-match.cjs');
const { loadStrikeGame } = require('../tools/strike-report/game-bundle.cjs');
const { recordDribble, straightStick } = require('../tools/ball-report/dribble-run.cjs');
const { readLegJoints } = require('../tools/joint-report/leg-joints.cjs');
const JOINTS = require('../src/data/match-sim-leg-joints.json');

const SIDES = ['Left', 'Right'], ROUNDING_DEGREES = 1.5, OUTWARD = { Left: 1, Right: -1 }, REACHED_METRES = 0.01, SAME_WAY_DEGREES = 20, SOLE_DEPTH = 0.012;

// A man who stands upright and looks along z, with every bone where the rig has it at rest.
async function standingMan() {
  const { scene, sampler } = await openView(path.join(__dirname, '..')), { THREE } = scene, { reachWithLeg } = await import(path.join(SRC, locate('leg-reach.js')));
  const [{ sample }] = samplesOf(recordDribble(await loadStrikeGame(), { seconds: 0.2, stick: straightStick() }), sampler);
  scene.actors.apply(sample);
  const actor = scene.runtime.players.find(player => !player.offPitch && !player.keeper);
  for (const side of SIDES) for (const part of ['UpLeg', 'Leg', 'Foot', 'ToeBase']) actor.bones[side + part].quaternion.identity();
  actor.bones.Hips.quaternion.identity();
  actor.model.rotation.set(0, 0, 0);
  actor.heading = 0;
  actor.model.updateMatrixWorld(true);
  return { THREE, actor, reachWithLeg, hip: side => actor.bones[`${side}UpLeg`].getWorldPosition(new THREE.Vector3()), toe: side => actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()) };
}

const boots = { 'flat ahead': [0, 0, 0], 'turned right round': [0, Math.PI, 0], 'on its edge': [0, 0, 1.4], 'toes up': [-1.4, 0, 0], 'toes down and out': [1.5, 1.2, 0] };
const spots = { 'under him': [0, -0.8, 0.1], 'far behind him': [0, -0.6, -0.9], 'across to the other side': [-0.7, -0.75, 0.2], 'far out': [1.2, -0.5, 0.1], 'at his own hip': [0, -0.05, 0.02], 'over his head': [0, 0.9, 0.3] };

for (const [where, spot] of Object.entries(spots)) test(`a leg that is wanted ${where}: no joint goes further than a man's, however the boot is wanted`, async () => {
  const { THREE, actor, reachWithLeg, hip } = await standingMan();
  for (const side of SIDES) for (const [how, [x, y, z]] of Object.entries(boots)) {
    reachWithLeg(actor, side, { toe: new THREE.Vector3(spot[0] * OUTWARD[side], spot[1], spot[2]).add(hip(side)), boot: new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y * OUTWARD[side], z * OUTWARD[side], 'YXZ')) });
    const leg = readLegJoints(actor, { THREE })[SIDES.indexOf(side)];
    for (const [joint, way] of [['hip', 'outward'], ['ankle', 'up'], ['ankle', 'turnedOut'], ['ankle', 'tilted']]) {
      const [least, most] = JOINTS[joint][way], angle = leg[joint][way];
      assert.ok(angle > least - ROUNDING_DEGREES && angle < most + ROUNDING_DEGREES, `${side} boot ${how}: the ${joint} goes ${angle.toFixed(0)} degrees ${way}`);
    }
    assert.ok(leg.knee.bent < JOINTS.knee.bent + ROUNDING_DEGREES, `${side} boot ${how}: the knee folds by ${leg.knee.bent.toFixed(0)} degrees`);
  }
});

test('a boot a man can put there is put there, and his knee looks the way its toes do', async () => {
  const { THREE, actor, reachWithLeg, hip, toe } = await standingMan();
  for (const side of SIDES) for (const turned of [-0.3, 0, 0.4]) {
    const wanted = new THREE.Vector3(0.05 * OUTWARD[side], -0.78, 0.3).add(hip(side)), boot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, turned * OUTWARD[side], 0));
    reachWithLeg(actor, side, { toe: wanted, boot });
    assert.ok(toe(side).distanceTo(wanted) < REACHED_METRES, `the ${side} toe is ${toe(side).distanceTo(wanted).toFixed(3)} m off`);
    const { ankle } = readLegJoints(actor, { THREE })[SIDES.indexOf(side)];
    assert.ok(Math.abs(ankle.turnedOut) < SAME_WAY_DEGREES, `the ${side} boot looks ${ankle.turnedOut.toFixed(0)} degrees away from its knee`);
  }
});

test('a boot the ankle has to turn does not dig into the grass', async () => {
  const { THREE, actor, reachWithLeg, hip } = await standingMan(), side = 'Right', sole = () => Math.min(...JOINTS.soleEdges.map(([x, y, z]) => new THREE.Vector3(-x, y, z).applyMatrix4(actor.bones.RightToeBase.matrixWorld).y));
  const flat = new THREE.Quaternion();
  for (const behind of [0.2, 0.35, 0.5]) {
    const wanted = new THREE.Vector3(0, -0.82, -behind).add(hip(side));
    reachWithLeg(actor, side, { toe: wanted, boot: flat });
    const heel = new THREE.Vector3(0, 0, -0.16).applyQuaternion(actor.bones.RightFoot.getWorldQuaternion(new THREE.Quaternion())).add(actor.bones.RightToeBase.getWorldPosition(new THREE.Vector3()));
    assert.ok(heel.y > wanted.y - SOLE_DEPTH, `${behind} m behind him the heel is ${(100 * (wanted.y - heel.y)).toFixed(1)} cm under the toe`);
    assert.ok(Number.isFinite(sole()));
  }
});

// How far the toe is off its place while he goes on over a boot that stands `high` below his hip, a centimetre at a time.
async function goOver({ side, high, heelUp }) {
  const { THREE, actor, reachWithLeg, hip, toe } = await standingMan(), boot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), heelUp);
  return Array.from({ length: 80 }, (_, centimetres) => {
    const spot = new THREE.Vector3(0, -high, -centimetres / 100).add(hip(side));
    reachWithLeg(actor, side, { toe: spot, boot });
    return { away: Math.hypot(toe(side).x - spot.x, toe(side).z - spot.z), low: spot.y - toe(side).y };
  });
}

const FARTHEST_PULL = 0.03, DEEPEST = 0.01;
for (const high of [0.55, 0.65, 0.75]) for (const heelUp of [0, 0.5, 1]) test(`a man goes on over a boot ${high} m under his hip, its heel up by ${heelUp}: it is not pulled away at once, nor down into the grass`, async () => {
  for (const side of SIDES) {
    const passed = await goOver({ side, high, heelUp }), pull = Math.max(...passed.slice(1).map(({ away }, index) => Math.abs(away - passed[index].away))), low = Math.max(...passed.map(picture => picture.low));
    assert.ok(pull < FARTHEST_PULL, `the ${side} toe is pulled ${(100 * pull).toFixed(1)} cm while he goes on by 1`);
    assert.ok(low < DEEPEST, `the ${side} toe is ${(100 * low).toFixed(1)} cm too low`);
  }
});
