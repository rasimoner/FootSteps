const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { loadScene } = require('./support/simulation-scene.cjs');

function career() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch()');
  return game;
}

test('a career goal keeps the clock still and resumes with the kickoff shape ready', () => {
  const { api } = career(), sim = api.M.simulation;
  const time = sim.matchTime;
  Object.assign(sim.match, { phase: 'goal', phaseSinceTick: sim.tick, kickoffTeamId: 'opponent' });
  for (const player of sim.teams.flatMap(team => team.players)) player.position = { x: 22, y: 18 };
  const ticks = Math.ceil(api.MATCH_SIM_DATA.match.goalPauseSeconds / api.MATCH_SIM_DATA.clock.stepSeconds);
  for (let index = 0; index < ticks; index++) api.stepSimulation(sim);
  assert.equal(sim.matchTime, time);
  assert.equal(sim.match.phase, 'kickoff');
  assert.ok(sim.teams.flatMap(team => team.players).every(player =>
    player.position.x === player.target.x && player.position.y === player.target.y));
  const readyTick = sim.tick;
  const waitTicks = Math.round(1 / api.MATCH_SIM_DATA.clock.stepSeconds);
  for (let index = 1; index < waitTicks; index++) {
    api.stepSimulation(sim);
    assert.equal(sim.match.phase, 'kickoff');
    assert.equal(sim.matchTime, time);
  }
  api.stepSimulation(sim);
  assert.equal(sim.match.phase, 'playing');
  assert.equal(sim.matchTime, time);
  assert.equal(sim.events.find(event => event.type === 'kickoff').tick - readyTick, waitTicks);
});

test('a held direction keeps the selected defender while a loose ball is rolling', () => {
  const { api } = career(), sim = api.M.simulation;
  const session = api.careerControl(api.M);
  const defender = session.team.players.find(player => player.slot === 'ST');
  const next = session.team.players.find(player => player !== defender && player.slot !== 'GK');
  sim.match.phase = 'playing';
  for (const player of sim.teams.flatMap(team => team.players)) player.position = { x: -28, y: -18 };
  Object.assign(defender, { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, heading: Math.PI });
  next.position = { x: 0, y: 9 };
  Object.assign(sim.ball, { teamId: 'opponent', ownerId: null, position: { x: 0, y: 12 }, velocity: { x: 0, y: 4 } });
  Object.assign(session, { manual: true, defending: true, selectedId: defender.id, switchAt: 0 });
  api.stepDerby(session, { x: 1, y: 0 });
  assert.equal(sim.ball.ownerId, null);
  assert.ok(sim.ball.position.y > 12);
  assert.equal(session.selectedId, defender.id);
  assert.ok(defender.velocity.x > 0, 'stick responds without waiting for the body to turn');
  assert.ok(Math.abs(defender.velocity.y) < 1e-8);
  api.stepDerby(session, { x: 1, y: 0, action: 'switch' });
  assert.equal(session.selectedId, next.id, 'explicit switch still has priority');
});

test('portrait corner frame keeps the near corner visible without aiming at the bare outer turf', async () => {
  const { followBall } = await loadScene();
  const { PerspectiveCamera, Vector3 } = await import('three');
  for (const end of [-1, 1]) for (const z of [25, 28, 31, 34]) {
    const camera = new PerspectiveCamera(46, 390 / 650, .1, 400);
    const ball = { position: new Vector3((z === 34 ? 52.5 : 46) * end, .11, z), velocity: new Vector3(0, 0, -2), restart: null };
    const lens = { full: true, time: Infinity, x: 0, z: 0 };
    followBall(camera, lens, { ball, players: [], tick: 5, physicsTime: 1 });
    const flag = ball.position.clone().project(camera);
    assert.ok(Math.abs(flag.x) < .9 && Math.abs(flag.y) < .9);
    const eye = camera.position;
    for (const x of [-1, 0, 1]) {
      const ray = new Vector3(x, -1, .5).unproject(camera).sub(eye);
      assert.ok(eye.z - eye.y * ray.z / ray.y < 40, `flat apron enters frame at z=${z}, end=${end}`);
    }
  }
});

test('after the goal the match still waits for a manual kickoff when our side restarts', () => {
  const { api } = career(), sim = api.M.simulation, session = api.careerControl(api.M);
  Object.assign(sim.match, { phase: 'goal', phaseSinceTick: sim.tick, kickoffTeamId: 'user' });
  Object.assign(session, { manual: true, defending: true });
  const ticks = Math.ceil(api.MATCH_SIM_DATA.match.goalPauseSeconds / api.MATCH_SIM_DATA.clock.stepSeconds);
  for (let index = 0; index < ticks; index++) api.stepDerby(session, {});
  assert.equal(sim.match.phase, 'kickoff');
  assert.equal(session.waiting, null);
  const time = sim.matchTime;
  api.stepDerby(session, { action: 'pass', power: .18 });
  assert.equal(sim.ball.flight, null);
  const ticksToWait = Math.round(1 / api.MATCH_SIM_DATA.clock.stepSeconds);
  for (let index = 1; index < ticksToWait; index++) api.stepDerby(session, {});
  assert.equal(session.waiting, 'kickoff');
  api.stepDerby(session, {});
  assert.equal(sim.matchTime, time);
  api.stepDerby(session, { action: 'pass', power: .18 });
  for (let index = 0; index < 5 && !sim.ball.flight; index++) api.stepDerby(session, {});
  assert.ok(sim.ball.flight);
  assert.equal(sim.match.phase, 'playing');
});

test('the goal caption is not carried into the resumed live play', async () => {
  const { simulationSceneCaption } = await loadScene();
  const frame = { contacts: [{ type: 'goal', time: 1 }], physicsTime: 1.5 };
  assert.equal(simulationSceneCaption({ ...frame, phase: 'goal' }).text, 'GOOOL!');
  assert.equal(simulationSceneCaption({ ...frame, phase: 'playing' }).text, '');
});

test('career stick angle still wins while repositioning for the previous dribble touch', () => {
  const { api } = career(), sim = api.M.simulation, session = api.careerControl(api.M);
  const player = session.team.players.find(candidate => candidate.slot === 'ST');
  Object.assign(player, { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, heading: 0 });
  api.placeSimulationBall(sim, { teamId: 'user', position: { x: 0, y: 6 }, velocity: { x: 0, y: 4 } });
  api.startCarry(sim, player);
  Object.assign(session, { manual: true, selectedId: player.id });
  api.stepDerby(session, { x: 1, y: 0 });
  assert.ok(player.target.x > 0);
  assert.equal(player.target.y, player.position.y);
});

test('the first frame after a goal cuts directly to the exact kickoff positions', () => {
  const game = loadGame({ quiet: true });
  const player = (x, velocity) => ({ id: 'p', heading: 0, position: { x, y: 0 }, velocity: { x: velocity, y: 0 } });
  const ball = { position: { x: 0, y: 0 }, height: 0, velocity: { x: 0, y: 0 } };
  const before = { tick: 50, half: 1, phase: 'goal', physicsTime: 5, matchTime: 60, players: [player(4, 2)], ball, contacts: [] };
  const after = { ...before, tick: 51, phase: 'playing', teamsRelocated: true, physicsTime: 5.1, players: [player(3, 0)] };
  const frame = game.api.sampleSimulationScene({ previousFrame: before, frame: after, accumulatorSeconds: 0 });
  assert.equal(frame.players[0].position.x, 3);
  assert.equal(frame.players[0].velocity.x, 0);
  assert.equal(frame.players[0].relocated, true);
});

test('a touch defender follows the displayed diagonal in front of either goal', async () => {
  const { followBall, careerScreenDirection } = await loadScene();
  const { PerspectiveCamera, Vector3 } = await import('three');
  const input = { x: -.28, y: -.86, action: 'tackle' };
  for (const aspect of [2.17, .62]) for (const side of [-1, 1]) {
    const camera = new PerspectiveCamera(46, aspect, .1, 400);
    const position = new Vector3(side * 31, 0, 10);
    followBall(camera, { full: true, time: Infinity, x: 0, z: 0 }, {
      ball: { position, velocity: new Vector3() }, players: [], tick: 4, physicsTime: 1,
    });
    const mapped = careerScreenDirection(input, position, camera);
    const start = position.clone().project(camera);
    const end = position.clone().add(new Vector3(mapped.x, 0, mapped.y)).project(camera);
    const measured = new Vector3((end.x - start.x) * aspect, start.y - end.y, 0).normalize();
    assert.ok(measured.dot(new Vector3(input.x, input.y, 0).normalize()) > .999999);
    assert.ok(Math.abs(Math.hypot(mapped.x, mapped.y) - Math.hypot(input.x, input.y)) < 1e-9);
    assert.equal(mapped.action, 'tackle');
  }
});

test('a manually steered defender does not run sideways on the old body heading', async () => {
  const { api } = career();
  const player = { id: 'p', heading: Math.PI, position: { x: -32, y: 10 }, velocity: { x: 5, y: 0 }, motionMode: 'manualSteering' };
  const frame = { phase: 'playing', physicsTime: 1, players: [player], contacts: [],
    ball: { ownerId: 'opponent', position: { x: -33, y: 10 }, height: 0, velocity: { x: 0, y: 0 } } };
  const sample = api.sampleSimulationScene({ frame, accumulatorSeconds: 0 }).players[0];
  assert.ok(Math.sin(sample.heading) > .75, 'body faces into actual travel on a hard reverse');
});

test('a wait for the throw button holds one steady 3D pose and one pass restarts the match',()=>{
  const {api}=career(), sim=api.M.simulation;
  sim.match.phase='playing';
  api.placeSimulationBall(sim,{teamId:'user',position:{x:0,y:34}});
  api.beginSimulationRestart(sim,{kind:'throwIn',teamId:'user',position:{x:0,y:34}});
  let input = {};
  const session=api.careerControl(api.M);
  api.setCareerControl(api.M,true,()=>{const next=input;input={};return next;});
  for(let i=0;i<300&&!(session.waiting&&!session.othersMove);i++) api.advanceExperimentalPlayback(.1,{maxSteps:1});
  assert.equal(session.waiting,'throwIn');
  const tick=sim.tick, time=sim.matchTime;
  api.advanceExperimentalPlayback(.1,{maxSteps:1});
  const observed=observeThrowWait(api);
  assert.ok(observed.every(value=>value===sim.time), 'no looping between the last two frames');
  assert.equal(sim.tick,tick);
  assert.equal(sim.matchTime,time);
  input={action:'pass',power:.35};
  for(let i=0;i<80&&!sim.events.some(event=>event.type==='throwIn');i++)api.advanceExperimentalPlayback(.1,{maxSteps:1});
  assert.equal(sim.events.filter(event=>event.type==='throwIn').length,1);
  assert.equal(sim.ball.restart,null);
});

function observeThrowWait(api) {
  return Array.from({length:12},()=>{
    api.advanceExperimentalPlayback(.017,{maxSteps:1});
    return api.sampleSimulationScene(api.M.simulationPlayback).physicsTime;
  });
}
