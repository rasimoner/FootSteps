const test = require('node:test');
const assert = require('node:assert/strict');
const { plain } = require('./support/lab.cjs');
const { skillFixture } = require('./support/ground-skills.cjs');
const { loadGame } = require('./support/game.cjs');
const { sceneFixture } = require('./support/simulation-scene.cjs');

for (const kind of ['rainbow', 'juggle']) for (const direction of [-1, 1]) {
  test(`${kind} has distinct actual touch origins, air trajectory and boot contact in direction ${direction}`, async () => {
    const fixture = skillFixture(direction);
    const game = loadGame({ quiet: true }), scene = await sceneFixture();
    assert.equal(fixture.api.beginSimulationAirSkill(fixture.simulation, fixture.owner, { kind, defenderId: fixture.defender.id }), true);
    const trace = traceSkill(fixture, { game, scene }, kind);
    assert.ok(fixture.simulation.events.some(event => event.type === 'skill' && event.kind === kind && !event.observed));
    verifyFlight(kind, trace);
  });
}

function traceSkill({ api, simulation, owner, defender, direction }, { game, scene }, kind) {
  const touches = [], positions = [], clearances = [];
  for (let tick = 0; tick < 40; tick++) {
    const before = structuredClone(simulation.ball);
    const events = simulation.events.length;
    api.stepSimulation(simulation);
    const previous = before.carry?.touchTick;
    clearances.push(planeClearance({ api, simulation, before }, events, direction));
    const ball = simulation.ball;
    if (newTouch(ball, kind, previous)) {
      touches.push({ height: ball.height, forward: (ball.position.x - owner.position.x) * direction, speed: ball.verticalVelocity });
      checkPose({ api, simulation, owner }, { game, scene }, kind);
    }
    positions.push({ height: ball.height, forward: (ball.position.x - owner.position.x) * direction,
      origin: (ball.position.x - 32.8 * direction) * direction, movingDefender: (ball.position.x - defender.position.x) * direction });
  }
  return { touches, positions, clearances };
}

function planeClearance({ api, simulation, before }, events, direction) {
  if (before.ownerId != null || before.velocity.x * direction <= 0 || before.height <= 0) return 0;
  const time = (32.8 * direction - before.position.x) / before.velocity.x;
  const step = api.MATCH_SIM_DATA.clock.stepSeconds;
  if (time < 0 || time > step) return 0;
  // A crossing between sampled ticks is valid only before the next real contact.
  const end = simulation.events.slice(events).find(event => ['firstTouch', 'tackle', 'ballOut'].includes(event.type));
  if (end && end.time < simulation.time - step + time) return 0;
  return api.predictSimulationBall(before, time).height;
}

function newTouch(ball, kind, previous) {
  return ball.carry?.skill?.kind === kind && ball.carry.touchTick != null && ball.carry.touchTick !== previous;
}

function checkPose({ api, simulation, owner }, { game, scene }, kind) {
  const before = plain(api.snapshotSimulation(simulation));
  const frame = game.api.sampleSimulationScene({ frame: game.api.captureSimulationFrame(simulation) }, { immediate: true });
  scene.actors.apply(frame);
  const actor = scene.runtime.players.find(actor => actor.id === owner.id);
  const { skill } = simulation.ball.carry, side = skill.side < 0 ? ['Right', 'Left'] : ['Left', 'Right'];
  const foot = kind === 'rainbow' && skill.phase === 3 ? side[0] + 'Foot' : side[1] + 'ToeBase';
  const gap = actor.bones[foot].getWorldPosition(new scene.THREE.Vector3()).distanceTo(new scene.THREE.Vector3().copy(frame.ball.position));
  assert.ok(gap < .3, `actual boot gap ${skill.phase}: ${gap}`);
  assert.equal(actor.model.position.x, owner.position.x);
  assert.equal(actor.model.position.z, owner.position.y);
  assert.deepEqual(plain(api.snapshotSimulation(simulation)), before);
}

function verifyFlight(kind, { touches, positions, clearances }) {
  if (kind === 'rainbow') {
    assert.equal(touches.length, 3);
    assert.ok(touches[1].forward < -.1 && touches[2].forward < -.1 && touches[2].height > .1, 'instep and heel actually meet behind the carrier');
    assert.ok(positions.some(point => point.height > 1.8 && Math.abs(point.forward) < .4), 'loft passes over the carrier');
  } else {
    assert.equal(touches.length, 2);
    assert.ok(touches[1].height > .35, 'second toe contact before landing');
  }
  assert.ok(Math.max(...clearances) > 1.8, 'continuous flight across the original defender plane clears 1.8 m');
  assert.ok(positions.some(point => point.height > 1.8 && point.movingDefender >= 0), 'actual moving defender also cleared');
}

for (const kind of ['rainbow', 'juggle']) test(`${kind} permits an actual opponent interception and no false successful skill`, () => {
  const { api, simulation, owner, defender } = skillFixture();
  assert.equal(api.beginSimulationAirSkill(simulation, owner, { kind, defenderId: defender.id }), true);
  for(let tick=0;tick<2;tick++) api.stepSimulation(simulation);
  defender.position = { ...simulation.ball.position }; defender.target = { ...defender.position };
  Object.assign(defender.attributes, { firstTouch:100, technique:100 });
  api.stepSimulation(simulation);
  assert.equal(simulation.ball.ownerId, defender.id);
  assert.ok(!simulation.events.some(event => event.type === 'skill' && event.kind === kind && !event.observed));
});

for (const kind of ['rainbow', 'juggle']) test(`${kind} checkpoint mid-air preserves next touch, flight, opponents, and RNG`, () => {
  const { api, simulation, owner, defender } = skillFixture();
  assert.equal(api.beginSimulationAirSkill(simulation, owner, { kind, defenderId: defender.id }), true);
  for(let tick=0;tick<3;tick++) api.stepSimulation(simulation);
  const restored = api.restoreSimulation(JSON.parse(JSON.stringify(api.snapshotSimulation(simulation))));
  for(let tick=0;tick<40;tick++) { api.stepSimulation(simulation); api.stepSimulation(restored); }
  assert.deepEqual(plain(api.readSimulation(restored)),plain(api.readSimulation(simulation)));
});

test('AI chooses a rear rainbow or a juggling escape by geometry and learnt ability; ordinary sombrero still has its own route', () => {
  for (const direction of [-1,1]) {
    const { api, simulation, owner, defender } = skillFixture(direction);
    assert.equal(api.chooseSimulationAirSkill(simulation, owner)?.kind, 'rainbow');
    defender.position = { x:32.2 * direction, y:.9 };
    assert.equal(api.chooseSimulationAirSkill(simulation, owner)?.kind, 'juggle');
    defender.position = { x:31.8 * direction, y:.1 };
    assert.equal(api.chooseSimulationAirSkill(simulation, owner)?.kind, 'sombrero');
    owner.attributes.technique=50;
    assert.equal(api.chooseSimulationAirSkill(simulation, owner), null);
  }
});

test('a planned rear strike that loses its contact envelope does not invent a kick', () => {
  const { api, simulation, owner, defender } = skillFixture();
  assert.equal(api.beginSimulationAirSkill(simulation, owner, { kind:'rainbow',defenderId:defender.id }), true);
  for(let i=0;i<4;i++)api.stepSimulation(simulation);
  simulation.ball.position.y += 1;
  const initial = simulation.ball.verticalVelocity;
  for(let i=0;i<4;i++)api.stepSimulation(simulation);
  assert.ok(!simulation.events.some(event=>event.type==='skill' && event.kind==='rainbow' && !event.observed));
  assert.ok(simulation.ball.verticalVelocity<=initial);
});

function careerAirSituation(direction, manual) {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();S.matchSalt=73;startMatch()');
  const { api } = game, simulation = api.M.simulation, control = api.careerControl(api.M);
  const team = control.team, rival = simulation.teams.find(candidate => candidate !== team);
  Object.assign(team,{direction}); Object.assign(rival,{direction:-direction});
  const owner = team.players.at(-1), defender = rival.players.at(-1);
  for (const player of [...team.players, ...rival.players]) {
    player.position = { x:-40 * direction, y:25 };
    player.target = { ...player.position };
  }
  Object.assign(owner.attributes, { technique:95, dribbling:95, firstTouch:95, vision:95 });
  owner.position = { x:30 * direction, y:0 }; owner.heading = direction < 0 ? Math.PI : 0;
  Object.assign(defender,{position:{x:32.8 * direction,y:.4},target:{x:32.8 * direction,y:.4}});
  defender.duel.nextTackleTick = 10000;
  api.placeSimulationBall(simulation, { teamId:team.id, ownerId:owner.id, position:{ x:30.35 * direction, y:0 } });
  api.forceSimulationDribble(simulation, owner.id);
  simulation.ownerDecision.dribble = { target:{x:40 * direction, y:0}, score:100 };
  Object.assign(control,{ manual, selectedId:owner.id });
  return { api, simulation, owner, defender, control };
}

for (const direction of [-1,1]) for (const manual of [false,true]) test(`career ${manual?'player':'manager'} rainbow uses the same real touches, direction ${direction}`, () => {
  const { api, simulation, owner, control } = careerAirSituation(direction, manual);
  api.stepDerby(control, manual ? { action:'skill', kind:'rainbow' } : {});
  for(let tick=0;tick<10;tick++) api.stepDerby(control,{});
  const event = simulation.events.find(item=>item.type==='skill' && item.kind==='rainbow' && !item.observed);
  assert.equal(event?.fromId, owner.id);
  assert.equal(simulation.ball.carry.skill.phase,3);
  assert.equal(simulation.ball.ownerId,null);
  assert.equal(control.selectedId,owner.id);
});

for (const direction of [-1,1]) test(`career manager AI chooses a legal juggling escape, direction ${direction}`,()=>{
  const {api,simulation,owner,defender,control}=careerAirSituation(direction,false);
  defender.position={x:32.8 * direction,y:.95};
  for(let tick=0;tick<10;tick++)api.stepDerby(control,{});
  assert.ok(simulation.events.some(event=>event.type==='skill' && event.kind==='juggle' && event.fromId===owner.id && !event.observed));
});

test('archived reference-clock AI retains its established sombrero choice', () => {
  const { api, simulation, owner } = skillFixture();
  simulation.clock.model = 'reference';
  assert.equal(api.chooseSimulationAirSkill(simulation, owner)?.kind, 'sombrero');
});
