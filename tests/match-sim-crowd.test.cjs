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
  const keys = ['uTime', 'uExcite', 'uExciteAway', 'uGoalTime', 'uEnd'];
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
