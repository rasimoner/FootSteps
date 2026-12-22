const test = require('node:test');
const assert = require('node:assert/strict');

test('the new cervical joint carries the torso bend while the head keeps the recorded gaze', async () => {
  const THREE = await import('three');
  const { poseCervicalChain } = await import('../src/core/presentation/sim/articulated-neck-pilot.js');
  const torso = new THREE.Bone(), neck = new THREE.Bone(), head = new THREE.Bone();
  torso.add(neck); neck.add(head);
  const axis = new THREE.Vector3(1,0,0);
  torso.quaternion.setFromAxisAngle(axis, .42);
  const source = { Neck: new THREE.Bone(), Head: new THREE.Bone() };
  source.Neck.quaternion.setFromAxisAngle(axis,-.32);
  source.Head.quaternion.setFromAxisAngle(axis,-.08);
  poseCervicalChain({neck,head}, source);
  const newGaze = neck.quaternion.clone().multiply(head.quaternion);
  const oldGaze = source.Neck.quaternion.clone().multiply(source.Head.quaternion);
  assert.ok(newGaze.angleTo(oldGaze) < 1e-6);
  assert.ok(neck.quaternion.angleTo(new THREE.Quaternion()) < .11);
  assert.ok(oldGaze.angleTo(new THREE.Quaternion()) > .39);
});

test('collar follows the torso, cervical skin follows neck and jaw follows head, with normalized weights', async () => {
  const { articulatedNeckSkin, neckBoneIndex } = await import('../src/core/presentation/sim/articulated-neck-pilot.js');
  const collar = articulatedNeckSkin({height:1.478,forward:0,legacyHeadWeight:0});
  const middle = articulatedNeckSkin({height:1.55,forward:.035,legacyHeadWeight:.77});
  const skull = articulatedNeckSkin({height:1.7,forward:.08,legacyHeadWeight:1});
  assert.equal(collar.weights[2],1);
  assert.equal(middle.indices[1],neckBoneIndex);
  assert.ok(middle.weights[1] > .8);
  assert.equal(skull.weights[0],1);
  for (const binding of [collar,middle,skull]) assert.ok(Math.abs(binding.weights.reduce((a,b)=>a+b,0)-1)<1e-8);
});

test('installing the cervical joint preserves all non-head bones and their bind transforms', async () => {
  const THREE = await import('three');
  const { installArticulatedNeck, neckBoneIndex } = await import('../src/core/presentation/sim/articulated-neck-pilot.js');
  const { body, bones } = makeBody(THREE);
  const inverses = body.skeleton.boneInverses.map(matrix => matrix.clone());
  const actor = {body,bones:{Neck:new THREE.Bone(),Head:new THREE.Bone()},syncBody:()=>{}};
  installArticulatedNeck(actor);
  assert.equal(body.skeleton.bones.length,14);
  assert.equal(bones[2].parent,body.skeleton.bones[neckBoneIndex]);
  assert.equal(body.skeleton.bones[neckBoneIndex].parent,bones[1]);
  for(let i=0;i<13;i++) {
    assert.equal(body.skeleton.bones[i],bones[i]);
    if(i!==2) assert.deepEqual(body.skeleton.boneInverses[i].elements,inverses[i].elements);
  }
  actor.syncBody(actor);
});

function makeBody(THREE) {
  const body = new THREE.SkinnedMesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial());
  const bones = Array.from({length:13},()=>new THREE.Bone());
  body.add(bones[0]); bones[0].position.y=.935;
  bones[0].add(bones[1]); bones[1].position.y=.112;
  bones[1].add(bones[2]); bones[2].position.y=.498;
  for(let i=3;i<13;i++) bones[0].add(bones[i]);
  body.updateMatrixWorld(true);
  body.bind(new THREE.Skeleton(bones));
  return { body,bones };
}

test('forward skull alignment translates the head rigidly and keeps the collar fixed', async () => {
  const THREE = await import('three');
  const { alignCervicalSurface, skullAlignmentOffset } = await import('../src/core/presentation/sim/articulated-neck-pilot.js');
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([.07,1.478,-.03, .05,1.525,-.03, .08,1.60,-.05, .08,1.78,-.08],3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,-1,0,0,-1,0,0,-1,0,0,-1],3));
  const before = geo.attributes.position.array.slice();
  alignCervicalSurface(geo, .022);
  const after = geo.attributes.position.array;
  assert.deepEqual(after.slice(0,3),before.slice(0,3));
  assert.ok(after[5]-before[5] > 0 && after[5]-before[5] < .022);
  for (const i of [2,3]) {
    assert.equal(after[i*3],before[i*3]);
    assert.equal(after[i*3+1],before[i*3+1]);
    assert.ok(Math.abs(after[i*3+2]-before[i*3+2]-.022)<1e-7);
  }
  assert.equal(skullAlignmentOffset(1.595,.022),.022);
  assert.ok(Math.abs(geo.attributes.normal.getY(1)) > .1);
});

test('aligned skull pivot moves forward without moving the collar or spine', async () => {
  const THREE = await import('three');
  const { installArticulatedNeck, neckBoneIndex } = await import('../src/core/presentation/sim/articulated-neck-pilot.js');
  const { body, bones } = makeBody(THREE);
  installArticulatedNeck({body,syncBody:()=>{}}, .022);
  const skull = new THREE.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[2].clone().invert());
  const neck = new THREE.Vector3().setFromMatrixPosition(body.skeleton.boneInverses[neckBoneIndex].clone().invert());
  assert.ok(Math.abs(skull.z-.014)<1e-7);
  assert.ok(Math.abs(neck.z+.024)<1e-7);
  assert.equal(skull.y,1.595);
  assert.equal(bones[2].parent,body.skeleton.bones[neckBoneIndex]);
});
