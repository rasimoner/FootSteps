const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

test('fictional identities are stable and Burak retains the approved head', async () => {
  const { rosterFaceIndex, approvedPortraitFit } = await import('../src/core/presentation/sim/fictional-roster-models.js');
  const burak = {id:6, name:'Burak', side:'user'};
  assert.equal(rosterFaceIndex(burak),0);
  assert.equal(approvedPortraitFit.neckProfile.headWidthFactor,1.045);
  const person = {id:'o5',name:'Kerem Ünal',side:'opp'};
  assert.equal(rosterFaceIndex(person),rosterFaceIndex({...person,role:'GK',no:99}));
  assert.notEqual(rosterFaceIndex(person),0);
  assert.equal(rosterFaceIndex({...person,appearanceClub:'Club'}),rosterFaceIndex({...person,id:'o18',appearanceClub:'Club'}));
  const faces = new Set(Array.from({length:22},(_,id)=>rosterFaceIndex({id,name:'Player '+id})));
  assert.ok(faces.size >= 12);
});

test('each offline head is finite, distinct and has a single neck opening', async () => {
  const { decodeRosterFaces } = await import('../src/core/presentation/sim/fictional-roster-models.js');
  const { faceBoundary } = await import('../src/core/presentation/sim/anatomical-neck-join.js');
  const bank = JSON.parse(readFileSync('src/assets/models/fictional-roster-bank.json','utf8'));
  const decoded = decodeRosterFaces(bank);
  assert.equal(decoded.length,23);
  assert.equal(new Set(decoded.map(face=>JSON.stringify(face.p))).size,23);
  for(const face of decoded) {
    assert.ok(face.p.every(Number.isFinite));
    assert.equal(face.c.length,face.p.length);
    assert.ok(face.i.every(index=>index>=0 && index<face.p.length/3));
    assert.ok(faceBoundary(face.i).length>=24);
    assert.equal(face.eyes.length,2);
  }
});

test('hand detail changes only at close-up thresholds and never replaces a keeper body',async()=>{
  const { updateRosterDetail, releaseRosterGeometry } = await import('../src/core/presentation/sim/roster-model-detail.js');
  const { Vector3 } = await import('three');
  let disposed=0;
  const distant={dispose:()=>disposed++}, detail={dispose:()=>disposed++};
  const player={body:{geometry:distant,userData:{portraitDetail:{distant,detail},ownedPortraitGeometries:[distant,detail]}},model:{position:new Vector3()}};
  const keeper={body:{geometry:{keeper:true},userData:{}},model:{position:new Vector3()}};
  const stage={runtime:{players:[player,keeper]},camera:{fov:46,position:new Vector3(0,0,40)},renderer:{domElement:{height:700}}};
  updateRosterDetail(stage); assert.equal(player.body.geometry,distant);
  stage.camera.position.z=3; updateRosterDetail(stage); assert.equal(player.body.geometry,detail);
  stage.camera.position.z=40; updateRosterDetail(stage); assert.equal(player.body.geometry,distant);
  assert.equal(keeper.body.geometry.keeper,true);
  releaseRosterGeometry(player.body); assert.equal(disposed,2);
});

test('all fictional heads retain intact neckline and fewer distant triangles',async()=>{
  const {decodeRosterFaces,approvedPortraitFit}=await import('../src/core/presentation/sim/fictional-roster-models.js');
  const {faceGeometry}=await import('../src/core/presentation/sim/santra-face-fit.js');
  const {distantFaceGeometry}=await import('../src/core/presentation/sim/portrait-distance-geometry.js');
  const bank=JSON.parse(readFileSync('src/assets/models/fictional-roster-bank.json','utf8'));
  const approved=JSON.parse(readFileSync('src/assets/models/fictional-head-pilot.json','utf8'));
  for(const asset of [approved,...decodeRosterFaces(bank)]){
    const full=faceGeometry(asset,approvedPortraitFit), distant=distantFaceGeometry(full);
    assert.ok(distant.index.count<full.index.count*.75);
    assert.ok(full.attributes.normal.array.every(Number.isFinite));
    const nearNeck=Array.from({length:full.attributes.position.count},(_,i)=>i).filter(i=>full.attributes.position.getY(i)<1.515);
    assert.ok(distant.attributes.position.count>=nearNeck.length);
    full.dispose();distant.dispose();
  }
});

test('keeper keeps original glove and boot geometry and binds new face to existing rig',async()=>{
  const THREE=await import('three');
  const { loadRig }=await import('../src/core/presentation/match3d/newview/rig.js');
  const { buildFootballerGeometry, PART }=await import('../src/core/presentation/match3d/newview/footballer.js');
  const { dressFictionalKeeper }=await import('../src/core/presentation/sim/fictional-keeper-model.js');
  const { approvedPortraitFit }=await import('../src/core/presentation/sim/fictional-roster-models.js');
  const rig=loadRig(require('../src/assets/models/footballer-rig.json'));
  const {skeleton,group}=rig.newInstance();
  const geometry=buildFootballerGeometry(skeleton,{keeper:true,customHead:true,refinedNeck:true});
  const body=new THREE.SkinnedMesh(geometry,new THREE.MeshPhongMaterial());
  group.add(body); body.bind(skeleton);
  dressFictionalKeeper({body},JSON.parse(readFileSync('src/assets/models/fictional-head-pilot.json','utf8')),approvedPortraitFit);
  assert.equal(body.geometry,geometry);
  assert.equal(body.skeleton,skeleton);
  assert.ok(geometry.attributes.part.array.includes(PART.glove));
  for(const portrait of body.userData.ownedPortraitGeometries){
    assert.ok(portrait.attributes.skinIndex.array.every(i=>i>=0&&i<skeleton.bones.length));
    assert.ok(portrait.attributes.skinWeight.array.every(Number.isFinite));
  }
});

test('wide roster faces are refined without shrinking the approved head or cervical joint',async()=>{
  const {decodeRosterFaces,approvedPortraitFit,rosterFaceFit}=await import('../src/core/presentation/sim/fictional-roster-models.js');
  const {faceGeometry,fitSkullPoint}=await import('../src/core/presentation/sim/santra-face-fit.js');
  const bank=JSON.parse(readFileSync('src/assets/models/fictional-roster-bank.json','utf8'));
  const approved=JSON.parse(readFileSync('src/assets/models/fictional-head-pilot.json','utf8'));
  const faces=decodeRosterFaces(bank);
  assert.equal(rosterFaceFit(approved,approved),approvedPortraitFit);
  assert.equal(rosterFaceFit(faces[0],approved),approvedPortraitFit);
  for(const face of [faces[5],faces[13]]){
    const fit=rosterFaceFit(face,approved);
    assert.equal(fit.neckProfile,approvedPortraitFit.neckProfile);
    const original=fitSkullPoint([.1,1.71,.04],approvedPortraitFit.proportions);
    const corrected=fitSkullPoint([.1,1.71,.04],fit.proportions);
    assert.ok(corrected[0]<original[0]*.94);
    assert.deepEqual(corrected.slice(1),original.slice(1));
    assert.deepEqual(fitSkullPoint([.05,1.55,-.03],fit.proportions),fitSkullPoint([.05,1.55,-.03],approvedPortraitFit.proportions));
    const before=faceGeometry(face,approvedPortraitFit),after=faceGeometry(face,fit);
    const p=before.attributes.position,q=after.attributes.position;
    for(let i=face.p.length/3;i<p.count;i++) assert.deepEqual([p.getX(i),p.getY(i),p.getZ(i)],[q.getX(i),q.getY(i),q.getZ(i)]);
    before.dispose();after.dispose();
  }
});

test('broadcast head surfaces are closed, consistently wound and free of overlapping triangles', async () => {
  const {decodeRosterFaces,rosterFaceFit}=await import('../src/core/presentation/sim/fictional-roster-models.js');
  const {faceGeometry}=await import('../src/core/presentation/sim/santra-face-fit.js');
  const {distantFaceGeometry}=await import('../src/core/presentation/sim/portrait-distance-geometry.js');
  const bank=JSON.parse(readFileSync('src/assets/models/fictional-roster-bank.json','utf8'));
  const approved=JSON.parse(readFileSync('src/assets/models/fictional-head-pilot.json','utf8'));
  for (const asset of [approved,...decodeRosterFaces(bank)]) {
    const near=faceGeometry(asset,rosterFaceFit(asset,approved)), far=distantFaceGeometry(near);
    assertClosedSurface(far);
    assert.ok(far.index.count<near.index.count*.75,'broadcast meshes remain lightweight');
    near.dispose();far.dispose();
  }
});

function assertClosedSurface(geometry) {
  const faces = new Set(), edges = new Map(), indices = geometry.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = [indices[i], indices[i+1], indices[i+2]];
    const key = triangle.slice().sort((a,b)=>a-b).join(':');
    assert.ok(!faces.has(key), 'overlapping triangle');
    faces.add(key);
    for(let j=0;j<3;j++) recordEdge(edges, triangle[j], triangle[(j+1)%3]);
  }
  for(const value of edges.values()) {
    assert.equal(value.count, 2, 'every edge belongs to two triangles');
    assert.equal(value.winding, 0, 'consistent winding');
  }
}

function recordEdge(edges, a, b) {
  const edge = a<b?`${a}:${b}`:`${b}:${a}`;
  const value = edges.get(edge)||{count:0,winding:0};
  value.count++;
  value.winding += a<b?1:-1;
  edges.set(edge, value);
}
