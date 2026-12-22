const test = require('node:test');
const assert = require('node:assert/strict');

test('shirt shoulder pilot removes redundant overlapping shoulder shells without changing the rest of the rig', async () => {
  const THREE = await import('three');
  const { preserveSantraBody } = await import('../src/core/presentation/sim/santra-face-fit.js');
  const rig = require('../src/core/presentation/santra/rig.json');
  for (let style=0;style<rig.styles.length-1;style++) {
    const source=rigGeometry(THREE, rig.styles[style].map(id=>rig.parts[id]));
    const input={rig,style,tone:'#d1a389',anatomy:true};
    const reference=preserveSantraBody(source,input);
    const candidate=preserveSantraBody(source,{...input,shoulderProfile:'single-shell'});
    const caps=rig.styles[style].map(id=>rig.parts[id]).filter(part=>Array.isArray(part.bone)&&part.bone[0]===1&&[6,11].includes(part.bone[1]));
    const count=caps.reduce((sum,part)=>sum+(part.rows.length-1)*part.segments*6,0);
    assert.equal(reference.index.count-candidate.index.count,count);
    for(const name of ['position','color','uv','skinIndex','skinWeight']) assert.deepEqual(candidate.attributes[name].array,reference.attributes[name].array);
    reference.dispose();candidate.dispose();
  }
});

function rigGeometry(THREE, parts) {
  const points=[], colors=[], uv=[], skin=[], weights=[], indices=[];
  const mesh = {points, colors, uv, skin, weights, indices};
  for (const part of parts) {
    for (let row=0;row<part.rows.length;row++) appendRigRow(mesh,part,row);
  }
  const geometry=new THREE.BufferGeometry();
  for(const [name,values,size] of [['position',points,3],['color',colors,3],['uv',uv,2],['skinIndex',skin,4],['skinWeight',weights,4]]) {
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
  }
  geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}

test('fuller head-neck candidate keeps the approved collar fixed and grows only toward the skull', async () => {
  const { neckProfiles } = await import('../src/core/presentation/sim/neck-profile-pilot.js');
  const base = neckProfiles['neck-shoulder-shell'], fuller = neckProfiles['neck-shoulder-volume'];
  assert.deepEqual(base.rings.at(-1),fuller.rings.at(-1));
  assert.equal(fuller.opening.center,base.opening.center);
  assert.equal(fuller.opening.y,base.opening.y);
  assert.ok(fuller.opening.depth > base.opening.depth && fuller.opening.width > base.opening.width);
  assert.equal(fuller.upperNapeRelief,base.upperNapeRelief);
  assert.ok(fuller.rings.every((ring,index)=>ring.y===base.rings[index].y && ring.head===base.rings[index].head));
});


function appendRigRow(mesh, part, row) {
  const stride=part.segments+1, [y,x,z,w,d]=part.rows[row];
  for(let j=0;j<stride;j++) {
    const a=2*Math.PI*j/part.segments-Math.PI/2, n=mesh.points.length/3;
    mesh.points.push(x+w*Math.sin(a),y,z+d*Math.cos(a));
    mesh.colors.push(.5,.5,.5);mesh.uv.push(.5,.5);mesh.skin.push(0,0,0,0);mesh.weights.push(1,0,0,0);
    if(row && j<part.segments) mesh.indices.push(n-stride,n-stride+1,n,n,n-stride+1,n+1);
  }
}

test('the requested three-percent head and neck profile preserves the collar and previous candidate', async () => {
  const { neckProfiles } = await import('../src/core/presentation/sim/neck-profile-pilot.js');
  const base = neckProfiles['neck-shoulder-shell'], next = neckProfiles['neck-volume-three'];
  assert.equal(next.headWidthFactor,1.03);
  assert.equal(next.headHeightFactor,1.03);
  assert.equal(next.headDepthFactor,1.03);
  assert.equal(neckProfiles['neck-shoulder-volume'].headWidthFactor,1.045);
  assert.equal(next.opening.width,base.opening.width*1.03);
  assert.deepEqual(next.rings.at(-1),base.rings.at(-1));
  assert.equal(next.upperNapeRelief,base.upperNapeRelief);
});
