const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { loadScene } = require('./support/simulation-scene.cjs');

function careerRestart(kind, direction) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();startMatch();setMatchView("3d")');
  const { api } = game, sim = api.M.simulation, session = api.careerControl(api.M);
  sim.teams.forEach((team, index) => { team.direction = index ? -direction : direction; });
  const taker = session.team.players.at(-1);
  const spot = { x: (kind === 'penalty' ? 41.5 : 4) * direction, y: 0 };
  taker.position = { ...spot };
  api.placeSimulationBall(sim, { teamId: session.team.id, position: spot });
  api.beginSimulationRestart(sim, { kind, teamId: session.team.id, position: spot, taker });
  Object.assign(session, { manual: true, selectedId: taker.id });
  return { api, sim, session, taker, spot };
}

function waitForManualKick({ api, sim, session }) {
  for (let step = 0; step < 500 && !session.waiting; step++) api.stepDerby(session);
  assert.ok(session.waiting, 'career accepts the restart input');
  assert.ok(sim.ball.restart);
}

function kick(context, input) {
  const { api, sim, session } = context;
  api.stepDerby(session, input);
  // The keeper has the whole pitch to cross before he stands on his line.
  for (let step = 0; step < 200 && sim.ball.restart; step++) api.stepDerby(session);
  assert.equal(sim.ball.restart, null);
}

for (const direction of [-1, 1]) {
  for (const [x, y] of [[-1, 0], [0, -1], [0, 1]]) {
    test(`manual penalty ${direction}, screen axis ${x},${y}: directed at goal and still able to miss`, () => {
      const context = careerRestart('penalty', direction);
      waitForManualKick(context);
      kick(context, { action: 'shot', power: .55, x, y });
      const { sim } = context, shot = sim.events.find(event => event.type === 'shot');
      assert.equal(shot.penalty, true);
      assert.equal(Math.sign(shot.target.x), direction);
      assert.equal(Math.sign(shot.target.y), x ? Math.sign(x * direction) : 0);
      assert.ok(Math.abs(shot.target.y) < 5);
      if (x) assert.ok(Math.abs(shot.target.y) > 3.66);
      assert.ok(sim.ball.velocity.x * direction > Math.abs(sim.ball.velocity.y));
    });
  }
}

test('a long manual free kick has a clear exit without cancelling normal interceptions', () => {
  const context = careerRestart('freeKick', 1), { api, sim, session, taker, spot } = context;
  const near = session.team.players.filter(player => player !== taker && player.slot !== 'GK').slice(0, 2);
  near[0].position = { x: spot.x + 1, y: 0 };
  near[1].position = { x: spot.x + 2, y: .5 };
  waitForManualKick(context);
  kick(context, { action: 'pass', power: 1, x: 1, y: 0 });
  const pass = sim.events.find(event => event.type === 'pass');
  assert.ok(pass.lofted && pass.distance >= 35);
  for (let step = 0; step < 4; step++) api.stepDerby(session);
  assert.ok(sim.ball.flight, 'the front teammate did not automatically collect a long free kick');
  assert.ok(sim.ball.position.x > spot.x + 4);
});

test('the manual penalty camera frames the feet, goal and both posts in each half', async () => {
  const api = await loadScene(), { Vector3, PerspectiveCamera } = await import('three');
  for (const direction of [-1, 1]) for (const aspect of [.6, 1.8]) {
    const camera = new PerspectiveCamera(), take = new Vector3(41 * direction, 0, 0);
    const ball = new Vector3(41.5 * direction, .11, 0);
    const frame = { ball: { position: ball, restart: { kind: 'penalty', teamId: 'user', takerId: 'p' } },
      players: [{ id: 'p', direction, teamId: 'user', position: take }] };
    const shot = api.manualPenaltyCameraShot(frame, { teamId: 'user', aspect });
    assert.equal(api.manualPenaltyCameraShot(frame, { teamId: 'away', aspect }), null);
    assert.ok((take.x - shot.position.x) * direction > 0);
    camera.position.copy(shot.position);
    camera.fov = shot.fov;
    camera.aspect = aspect;
    camera.lookAt(shot.look);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    for (const point of [take, ball, new Vector3(52.5 * direction, 2.44, -3.66), new Vector3(52.5 * direction, 2.44, 3.66)]) {
      const projected = point.clone().project(camera);
      assert.ok(Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1);
    }
  }
});

for (const onside of [true, false]) {
  test(`a striker beyond the keeper makes an ${onside ? 'onside' : 'offside'} touch, never a penalty by itself`, () => {
    const { api, sim, session } = careerRestart('freeKick', 1);
    const [shooter, receiver] = session.team.players.slice(-2);
    const defense = sim.teams.find(team => team !== session.team);
    for (const player of sim.teams.flatMap(team => team.players)) player.position = { x: 10, y: 20 };
    shooter.position = { x: 38, y: 0 };
    receiver.position = { x: onside ? 40 : 46, y: 0 };
    defense.players.find(player => player.slot === 'GK').position = { x: 41, y: 3 };
    defense.players.find(player => player.slot !== 'GK').position = { x: 42, y: -3 };
    api.placeSimulationBall(sim, { ownerId: shooter.id, teamId: session.team.id, position: shooter.position });
    api.requestSimulationShot(sim);
    receiver.position = { x: 49, y: 0 };
    api.controlSimulationBall(sim, { player: receiver, fraction: 0, previous: receiver.position },
      { startTime: sim.time, before: { position: receiver.position, velocity: { x: 15, y: 0 }, height: .2, verticalVelocity: 0 } });
    assert.equal(sim.events.some(event => event.type === 'offside'), !onside);
    assert.equal(sim.events.some(event => event.type === 'foul' || event.type === 'penalty'), false);
    if (!onside) {
      assert.equal(sim.ball.restart.kind, 'freeKick');
      assert.equal(sim.ball.restart.indirect, true);
      assert.equal(sim.ball.restart.teamId, defense.id);
    }
  });
}

test('manager free kicks use the same teammate clearance as controlled free kicks', () => {
  const { api, sim, session, taker, spot } = careerRestart('freeKick',1);
  const near = session.team.players.find(player=>player!==taker && player.slot!=='GK');
  near.position={x:spot.x+1,y:spot.y};
  const manual = api.simulationRestartLayout(sim,sim.ball.restart);
  session.manual=false;
  api.stepSimulation(sim);
  const target=sim.ball.restart.targets[near.id];
  assert.deepEqual(target, manual[near.id]);
  assert.ok(Math.hypot(target.x-spot.x,target.y-spot.y)>=6);
});
