const test = require('node:test');
const assert = require('node:assert/strict');
const { sceneFixture } = require('./support/simulation-scene.cjs');

function canvasFixture() {
  const labels = [], colors = [];
  const context = { fillText: text => labels.push(text), fillRect() { colors.push(this.fillStyle); } };
  return { labels, colors, getContext: () => context };
}

test('career outfield kit and lettering follow the roster, keepers retain their mesh', async () => {
  const { api, runtime } = await sceneFixture();
  const kit = api.simulationSceneKit({primaryColor:'#117733', secondaryColor:'#ee9922'}, {teamId:'user'});
  const canvas = canvasFixture();
  const player = runtime.addPlayer({key:'user:41', no:87, kit, name:'Kaya'});
  const keeper = runtime.addPlayer({key:'opp:1', keeper:true, kit});
  const original = keeper.body;
  api.dressCareerPlayer(keeper, canvas);
  assert.equal(keeper.body, original);
  assert.deepEqual(canvas.labels, []);
  api.dressCareerPlayer(player, canvas);
  assert.deepEqual(canvas.labels, [87,'Kaya']);
  assert.ok(canvas.colors.includes(kit.shirt) && canvas.colors.includes(kit.shorts));
  assert.equal(player.body.skeleton.bones.length, 13);
  assert.equal(player.model.children.filter(c => c.isSkinnedMesh).length, 1);
});

for (const action of ['walk','run','pass','shot']) test('career Santra rig follows '+action, async () => {
  const { api, runtime, THREE } = await sceneFixture();
  const kit = api.simulationSceneKit({primaryColor:'#334455',secondaryColor:'#ffeedd'}, {teamId:'opponent'});
  const player = runtime.addPlayer({key:'opp:34', no:34, kit, name:'Deniz'});
  api.dressCareerPlayer(player,canvasFixture());
  const speed = {walk:1.6,run:4}[action] ?? 0;
  player.vel.z = speed;
  if (!speed) runtime.startAction(player,action);
  checkFoot({ player, runtime, THREE }, action, speed);
});

function checkFoot({player, runtime, THREE}, action, speed) {
  const foot = player.body.skeleton.bones[5], position = new THREE.Vector3();
  let travel = 0;
  for (let i=0;i<60;i++) {
    runtime.S.t=i/60;
    player.pos.z=speed*runtime.S.t;
    runtime.pose(player,1/60);
    player.syncBody(player);
    player.model.updateMatrixWorld(true);
    const current = foot.getWorldPosition(new THREE.Vector3());
    const delta = current.distanceTo(position);
    if (i) {
      assert.ok(delta < .4, action+' foot discontinuity '+delta);
      travel += delta;
    }
    position.copy(current);
    assert.ok(foot.quaternion.equals(player.bones.RightFoot.quaternion));
    assert.equal(player.body.parent,player.model);
    checkAnkles(player, THREE);
  }
  assert.ok(travel > .25);
}

function plantedStep(player, side, previous) {
  const ankle = player.body.skeleton.bones[side === 'Right' ? 5 : 10];
  const toe = player.bones[side+'ToeBase'];
  const source = toe.getWorldPosition(toe.position.clone());
  const visible = ankle.localToWorld(toe.position.clone());
  const last = previous[side];
  previous[side] = { source, visible };
  if (!last || Math.max(last.source.y,source.y) > .07) return null;
  const change = visible.clone().sub(last.visible).sub(source.clone().sub(last.source));
  return Math.hypot(change.x, change.z);
}

test('career scene preserves planted steps on both feet through live poses', async () => {
  const { loadGame } = require('./support/game.cjs');
  const game = loadGame({quiet:true});
  game.run('S=fresh();init();S.matchSalt=73;startMatch()');
  const frame = game.api.sampleSimulationScene(game.api.M.simulationPlayback,{immediate:true});
  const sample = frame.players.find(p => p.slot !== 'GK');
  frame.players = [sample];
  sample.heading = 0;
  const { api, runtime } = await sceneFixture();
  const kit = api.simulationSceneKit({primaryColor:'#334455',secondaryColor:'#ffeedd'},sample);
  const actors = api.createSimulationActors(runtime, p => ({key:p.id,id:p.id,no:p.number,name:game.api.M.simulationNames[p.id],kit}),
    p => api.dressCareerPlayer(p,canvasFixture()));
  for (const speed of [1.6,4]) checkPlants({actors,runtime}, {frame,sample}, speed);
});

function checkPlants({actors,runtime}, {frame,sample}, speed) {
  const previous = {}, steps = [];
  for (let i=0;i<120;i++) {
    frame.physicsTime += 1/60;
    sample.position.z += speed/60;
    actors.apply(frame);
    for (const side of ['Left','Right']) steps.push(plantedStep(runtime.players[0],side,previous));
  }
  const measured = steps.filter(value => value != null);
  // The legs are solved more than once in a picture: a hundredth of a millimetre is as exact as that gets.
  assert.ok(Math.max(...measured) < 1e-5, "extra planted drift: "+Math.max(...measured));
  assert.ok(measured.length > 0);
}

function checkAnkles(player, THREE) {
  for (const [index,side] of [[5,"Right"],[10,"Left"]]) {
    const ankle = player.body.skeleton.bones[index];
    const source = player.bones[side+"Foot"];
    assert.ok(ankle.getWorldPosition(new THREE.Vector3()).distanceTo(source.getWorldPosition(new THREE.Vector3())) < 1e-6);
  }
}
