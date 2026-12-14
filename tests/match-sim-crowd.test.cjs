const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScene } = require('./support/simulation-scene.cjs');

test('both bowls use stepped rows, clear aisles and a separated visiting block', async () => {
  const { terraceLayout } = await loadScene();
  for (const [name, sides] of [['stadium', 4], ['broadcast', 3]]) {
    const blocks = terraceLayout(name);
    assert.equal(new Set(blocks.map(block => block.yaw)).size, sides);
    const seats = blocks.flatMap(block => block.seats);
    const visitors = seats.filter(seat => seat.away);
    assert.ok(visitors.length > 500 && visitors.length < seats.length / 5);
    assert.ok(seats.some(seat => seat.row === 0));
    assert.ok(seats.some(seat => seat.row > 20 && seat.y > 12));
    assert.deepEqual(blocks[1], terraceLayout(name)[1]);
    if (name === 'stadium') {
      assert.ok(visitors.every(seat => seat.x <= -59 && seat.z > 15));
      assert.ok(!seats.some(seat => seat.x <= -59 && seat.z >= 11.8 && seat.z <= 15));
    }
  }
});

function support() {
  const keys = ['uTime', 'uExcite', 'uExciteAway', 'uGoalTime', 'uEnd', 'uHomeSurge', 'uAwaySurge'];
  const material = () => ({ uniforms: Object.fromEntries(keys.map(key => [key, { value: 0 }])) });
  return { crowdMat: material(), flagMat: material() };
}

test('both team conventions follow danger, goal origin and rewind without changing the match', async () => {
  const { animateSimulationCrowd } = await loadScene();
  for (const [teamId,userHome] of [['away',true],['user',false],['opponent',true]]) {
    const stadium = support(), u = stadium.crowdMat.uniforms;
    const frame = { players:[{id:3,teamId,direction:1}], ball:{ownerId:3,position:{x:43,z:3}},
      physicsTime:6, contacts:[{type:'goal',teamId,time:7,toPos:{x:52.6}}] };
    const snapshot = structuredClone(frame);
    animateSimulationCrowd(stadium,frame,userHome);
    assert.ok(u.uExciteAway.value > u.uExcite.value && u.uExciteAway.value < 1);
    assert.deepEqual(frame,snapshot);
    frame.physicsTime = 8;
    animateSimulationCrowd(stadium,frame,userHome);
    assert.equal(u.uGoalTime.value,7);
    assert.equal(stadium.flagMat.uniforms.uEnd.value,1);
    assert.equal(u.uExciteAway.value,1);
    frame.physicsTime = 5;
    frame.ball.position.x = 0;
    animateSimulationCrowd(stadium,frame,userHome);
    assert.equal(u.uExciteAway.value,u.uExcite.value);
    assert.ok(u.uGoalTime.value < 0);
  }
});

function crowdFrame(overrides) {
  return { physicsTime: 10, phase: 'playing', players: [{ id: 1, teamId: 'home', direction: 1 },
    { id: 2, teamId: 'away', direction: -1 }], ball: { position: { x: 0, z: 0 } }, contacts: [], ...overrides };
}

async function crowdAt(frame) {
  const { animateSimulationCrowd } = await loadScene();
  const stadium = support();
  animateSimulationCrowd(stadium, frame, true);
  return Object.fromEntries(Object.entries(stadium.crowdMat.uniforms).map(([key, entry]) => [key, entry.value]));
}

test('only a dangerous attack or a pending penalty builds tension; routine stoppages do not', async () => {
  const idle = await crowdAt(crowdFrame({ ball: { position: { x: 32, z: 0 }, shot: { teamId: 'home' } } }));
  const danger = await crowdAt(crowdFrame({ ball: { position: { x: 44, z: 0 }, shot: { teamId: 'home' } } }));
  const wing = await crowdAt(crowdFrame({ ball: { position: { x: 44, z: 32 }, ownerId: 1 } }));
  assert.ok(danger.uExcite > idle.uExcite && danger.uExcite > wing.uExcite && danger.uExcite < .85);
  const penalty = await crowdAt(crowdFrame({ ball: { restart: { kind: 'penalty', teamId: 'away' } } }));
  assert.ok(penalty.uExciteAway > penalty.uExcite && penalty.uExcite > idle.uExciteAway);
  assert.equal(penalty.uGoalTime, -1);
  const throwIn = await crowdAt(crowdFrame({ ball: { restart: { kind: 'throwIn', teamId: 'away' }, position: { x: -49, z: 0 }, ownerId: 2 } }));
  assert.equal(throwIn.uExciteAway, idle.uExciteAway);
});

test('post and difficult on-target save lift the correct section briefly, never ahead of the event', async () => {
  const post = { type: 'post', time: 9.7, fromId: 1 };
  const save = { type: 'save', time: 10.4, fromId: 2, onTarget: true, lastMoment: true };
  const frame = crowdFrame({ contacts: [post, save] });
  const rise = await crowdAt(frame);
  assert.ok(rise.uHomeSurge > .5);
  assert.equal(rise.uAwaySurge, 0);
  assert.equal(rise.uGoalTime, -1);
  const heldForMoment = await crowdAt({ ...frame, physicsTime: 10.7 });
  assert.ok(heldForMoment.uAwaySurge > .5);
  assert.equal(heldForMoment.uHomeSurge, 0);
  assert.equal(heldForMoment.uGoalTime, -1);
  const rewind = await crowdAt({ ...frame, physicsTime: 9.6 });
  const expired = await crowdAt({ ...frame, physicsTime: 12 });
  assert.equal(rewind.uHomeSurge + rewind.uAwaySurge + expired.uHomeSurge + expired.uAwaySurge, 0);
  assert.deepEqual(await crowdAt(frame), rise);
});

test('routine saves do not fire a pulse and a goal overrides existing reactions', async () => {
  const save = { type: 'save', time: 9.7, fromId: 2, onTarget: true, reachDifficulty: .2 };
  const routine = await crowdAt(crowdFrame({ contacts: [save] }));
  assert.equal(routine.uAwaySurge, 0);
  const wide = await crowdAt(crowdFrame({ contacts: [{ ...save, onTarget: false, lastMoment: true }] }));
  assert.equal(wide.uAwaySurge, 0);
  const goal = { type: 'goal', teamId: 'home', time: 9.8, toPos: { x: 52.5 } };
  const next = await crowdAt(crowdFrame({ contacts: [goal, { ...save, time: 9.9, lastMoment: true }] }));
  assert.equal(next.uHomeSurge + next.uAwaySurge, 0);
  assert.equal(next.uExcite, 1);
  assert.equal(next.uGoalTime, 9.8);
});

test('a fixture rebuild replaces both palettes, culls hidden tiers and keeps one level per section', async () => {
  const { createTerraces } = await loadScene(), T = await import('three');
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(48,2,.1,300);
  const context = new Proxy({createLinearGradient:() => ({addColorStop(){}})}, {get:(obj,key) => obj[key] ?? (() => {})});
  global.document = {createElement:() => ({getContext:() => context})};
  try {
    const stands = createTerraces(scene,'broadcast');
    const first = stands.buildCrowd('#ffccee','#ff4020','#663344','#ffd400');
    const active = stands.buildCrowd('#aa00aa','#111111','#FFFFFF','#447755','d','h');
    assert.ok(first.every(mesh => !mesh.parent));
    const u = stands.flagMat.uniforms;
    assert.deepEqual(u.primary.value.map(c => c.getHexString()),['aa00aa','ffffff']);
    assert.deepEqual(u.patterns.value.toArray(),[2,1]);
    verifyVisibility({scene,camera}, active, stands);
  } finally { delete global.document; }
});

function verifyVisibility({scene,camera}, active, stands) {
  const detail = active.filter(mesh => mesh.geometry.attributes.cut);
  const show = z => {
    camera.position.set(0,4,z);
    camera.lookAt(0,3,-41);
    camera.updateMatrixWorld();
    scene.onBeforeRender(null,scene,camera);
  };
  show(-31);
  assert.ok(detail.some(mesh => mesh.visible));
  assert.ok(active.some(mesh => !mesh.visible));
  show(7);
  assert.ok(detail.every(mesh => !mesh.visible));
  assert.ok(active.some(mesh => mesh.visible && mesh.material === stands.crowdMat));
  show(-43);
  assert.ok(detail.every(mesh => !mesh.visible));
}

test('goal cutaway frames the scoring supporters and returns before the kickoff', async () => {
  const { goalCrowdShot, terraceLayout } = await loadScene();
  const goal = { type: 'goal', teamId: 'user', fromId: 1, time: 9, toPos: { x: 52.5 } };
  const frame = crowdFrame({ phase: 'goal', contacts: [goal] });
  const home = goalCrowdShot(frame, { userHome: true, aspect: 2 });
  const away = goalCrowdShot(frame, { userHome: false, aspect: .6 });
  assert.equal(home.side, 'home');
  assert.equal(away.side, 'away');
  assert.ok(home.look.x > 59 && away.look.x < -59 && away.look.z > 15);
  assert.ok(Math.abs(home.position.x) < 59 && Math.abs(away.position.x) < 59);
  assert.ok(away.fov > home.fov);
  const seats = terraceLayout('stadium').flatMap(block => block.seats);
  for (const shot of [home, away]) assert.ok(seats.some(seat => seat.away === (shot.side === 'away')
    && Math.hypot(seat.x - shot.look.x, seat.z - shot.look.z) < 1.5));
  assert.equal(goalCrowdShot({ ...frame, physicsTime: 9.3 }, { userHome: true, aspect: 2 }), null);
  assert.equal(goalCrowdShot({ ...frame, physicsTime: 11 }, { userHome: true, aspect: 2 }), null);
  assert.equal(goalCrowdShot({ ...frame, phase: 'playing' }, { userHome: true, aspect: 2 }), null);
});
