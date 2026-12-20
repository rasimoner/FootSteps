const test = require('node:test');
const assert = require('node:assert/strict');
const { labFixture, plain } = require('./support/lab.cjs');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

function goalRecording(direction, height) {
  const {input}=labFixture({seed:901}), {api}=loadGame({skip:['main.js'],quiet:true});
  input.match = false;
  arrangeTeams(input,direction);
  const shooter = input.teams[0].players.at(-1), keeper = input.teams[1].players[0];
  shooter.position = { x: 23 * direction, y: 0 }; keeper.position = { x: 10 * direction, y: -25 };
  input.ball = { position: { ...shooter.position }, teamId:'home', ownerId:shooter.id };
  const simulation = api.createSimulation(input);
  simulation.automaticPasses=false;
  fireRaisedShot(api,simulation,{direction,height});
  const frames=[plain(api.captureSimulationFrame(simulation))];
  for (let tick=0;tick<30 && simulation.match.phase !== 'goal';tick++) {
    api.stepSimulation(simulation); frames.push(plain(api.captureSimulationFrame(simulation)));
  }
  const goal=simulation.events.find(event=>event.type==='goal');
  assert.ok(goal,'real shot crosses the line');
  return {api,simulation,frames,goal};
}

function arrangeTeams(input,direction) {
  for (const [side, team] of input.teams.entries()) {
    team.direction = side ? -direction : direction;
    for (const [slot, player] of team.players.entries()) player.position = { x: (-25 + side * 4) * direction, y: -28 + slot * 5 };
  }
}

function fireRaisedShot(api,simulation,{direction,height}) {
  const owner=simulation.teams[0].players.at(-1);
  api.releaseSimulationShot(simulation,owner,{ ...api.evaluateSimulationShot(simulation,owner), target:{x:52.5*direction,y:3,height},power:32 });
  const dx=52.5*direction-simulation.ball.position.x, dy=3-simulation.ball.position.y;
  const duration=Math.hypot(dx,dy)/32;
  simulation.ball.velocity={x:dx/duration,y:dy/duration};
  simulation.ball.verticalVelocity=(height+9.81*duration**2/2)/duration;
}

function at(recording, time) {
  const {api,frames}=recording;
  const index=frames.findIndex(frame=>frame.physicsTime>=time-1e-9);
  const frame=frames[Math.max(0,index)], previousFrame=frames[Math.max(0,index-1)];
  return api.sampleSimulationScene({frame,previousFrame,accumulatorSeconds:time-previousFrame.physicsTime});
}

for(const direction of [-1,1]) test('a raised goal reaches the recorded crossing without descending then jumping, direction '+direction,async()=>{
  const recording=goalRecording(direction,1.35), {goal,frames,simulation}=recording;
  const time=goal.physicsTime, before=frames.at(-2);
  assert.ok(goal.height>.65,'raised goal fixture');
  assert.equal(frames.at(-1).ball.height,0,'motor stops the attack and resets its height');
  const expected=before.ball.height+(goal.height-before.ball.height)*.9+.11;
  const near=time-(time-before.physicsTime)*.1;
  assert.ok(Math.abs(at(recording,near).ball.position.y-expected)<.025,'sample stays on actual flight, not toward zeroed height ('+at(recording,near).ball.position.y.toFixed(3)+' vs '+expected.toFixed(3)+')');
  const {replay,ball}=await recordReplay(recording);
  assert.ok(replay.startGoal({...goal,time}));
  const {start,end}=replay.metadata;
  replay.seek((near-start)/(end-start),1.5);
  assert.ok(Math.abs(ball.position.y-expected)<.05,'recorded replay follows the same approach');
  replay.seek(1,1.5);
  assert.ok(Math.abs(ball.position.y-goal.height-.11)<.015);
  replay.seek(.2,1.5);replay.selectCamera('goal',1.5);replay.seek(1,1.5);
  assert.ok(Math.abs(ball.position.y-goal.height-.11)<.015);
  assert.equal(simulation.match.score.home,1);
});

async function recordReplay(recording) {
  const {goal,frames}=recording,time=goal.physicsTime;
  const scene=await sceneFixture(),ball=new scene.THREE.Object3D(),camera=new scene.THREE.PerspectiveCamera();
  const replay=scene.api.createSimulationReplay(scene.runtime,ball,camera);
  for(let n=0;n<=Math.ceil(time*60);n++){
    const sample=at(recording,Math.min(n/60,frames.at(-1).physicsTime));
    scene.actors.apply(sample);ball.position.copy(sample.ball.position);replay.record(sample);
  }
  return {replay,ball};
}
