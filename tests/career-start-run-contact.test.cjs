const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function acceleratingCarrier(direction, pressured, { opponent = false, ball = { ahead: 0.35, beside: 0 } } = {}) {
  const {api, run} = loadGame({quiet:true});
  run("S=fresh();init();S.matchSalt=73;startMatch();setMatchView('3d')");
  const sim = api.M.simulation, game = api.careerControl(api.M);
  const [us, them] = opponent ? [...sim.teams].reverse() : sim.teams;
  const owner = us.players.find(a => a.slot === 'LCM');
  us.direction = direction; them.direction = -direction;
  for (const [side, team] of sim.teams.entries()) for (const [index, player] of team.players.entries()) {
    Object.assign(player, {position:{x:-direction*(side?30:15), y:index*4-20}, velocity:{x:0,y:0}});
  }
  Object.assign(owner,{position:{x:direction*10,y:0}, heading:direction>0?0:Math.PI, velocity:{x:0,y:0}});
  if (pressured) Object.assign(them.players[3], {position:{x:direction*11.4,y:.4},heading:Math.PI});
  api.placeSimulationBall(sim,{position:{x:direction*(10+ball.ahead),y:ball.beside},teamId:us.id,ownerId:owner.id});
  api.forceSimulationDribble(sim,owner.id);
  api.resumeLive(); game.manual=false;
  return {api,sim,game,owner};
}

for (const direction of [-1,1]) for (const manual of [false,true]) {
  test(`${manual ? 'player' : 'manager'} carrier from standstill does not outrun his own touch direction ${direction}`,()=>{
    const {api,sim,game,owner}=acceleratingCarrier(direction,false);
    game.manual=manual; game.selectedId=owner.id;
    let worst = 0; let jump = 0;
    for(let i=0;i<20;i++){
      const before = Math.hypot(sim.ball.velocity.x,sim.ball.velocity.y);
      api.stepDerby(game,manual?{x:direction,y:0,run:true}:{});
      const b=sim.ball;
      if (b.ownerId===owner.id && i<10) jump=Math.max(jump,Math.hypot(b.velocity.x,b.velocity.y)-before);
      assert.ok(b.ownerId===owner.id || b.carry?.playerId===owner.id, 'no self-dispossession');
      worst=Math.min(worst,(b.position.x-owner.position.x)*direction);
    }
    assert.ok(jump<4,`self-reacquisition speed jumps ${jump}m/s`);
    assert.ok(worst>=-.18,`ball falls behind by ${-worst}m`);
    assert.ok((owner.position.x-direction*10)*direction>4,'the run is not artificially slowed');
  });

  if (!manual) test(`opponent can genuinely take the same accelerating carry direction ${direction}`,()=>{
    const {api,sim,game,owner}=acceleratingCarrier(direction,true);
    for(let i=0;i<20;i++)api.stepDerby(game,{});
    assert.ok(sim.events.some(e=>e.type==='firstTouch' && e.fromId===owner.id && e.toId!==owner.id || e.type==='tackle' && e.toId===owner.id && e.success));
  });
}


for (const direction of [-1, 1]) {
  test(`opposing carrier also keeps the ball ahead when accelerating direction ${direction}`, () => {
    const { api, sim, game, owner } = acceleratingCarrier(direction, false, { opponent: true });
    for (let index = 0; index < 15; index++) {
      api.stepDerby(game, {});
      assert.equal(sim.ball.ownerId ?? sim.ball.carry?.playerId, owner.id);
      assert.ok((sim.ball.position.x - owner.position.x) * direction >= -.18);
    }
  });
}

test('an established moving carry retains its original release interval and speed', () => {
  const { api, sim, owner } = acceleratingCarrier(1, false);
  owner.attributes.dribbling = 100;
  owner.attributes.technique = 100;
  owner.gait = 'sprint';
  owner.motionMode = 'dribble';
  owner.velocity = { x: owner.limits.maxSpeed * owner.carrySpeedRatio, y: 0 };
  sim.ownerDecision.dribble = { target: { x: 30, y: 0 } };
  sim.ownerDecision.pressure = 0;
  const data = api.MATCH_SIM_DATA;
  const settings = data.dribbling;
  const distance = (settings.touchMinimum + owner.carrySpeedRatio * settings.touchSpeedDistance) * (1 + settings.naturalTouchLead);
  const duration = Math.max(settings.touchMinimumSeconds, distance / owner.velocity.x);
  api.kickSimulationDribble(sim, owner, false);
  assert.equal(sim.ball.controlAfterTick - sim.tick, Math.ceil((duration - data.clock.epsilon) / data.clock.stepSeconds));
  assert.ok(Math.abs(sim.ball.velocity.x - (distance / duration + data.ball.rollingDeceleration * duration / 2)) < 1e-8);
});

test('early recovery does not beat an opponent already in contact with the same ball', () => {
  const { api, sim, game, owner } = acceleratingCarrier(1, false);
  for (let index = 0; index < 4; index++) api.stepDerby(game, {});
  assert.equal(sim.ball.ownerId, null);
  const ball = sim.ball, rival = sim.teams[1].players[3];
  const before = { position: { ...ball.position }, velocity: { ...ball.velocity }, height: 0, verticalVelocity: 0 };
  rival.position = { ...before.position };
  api.captureSimulationPlayerPositions(sim);
  owner.position.x += .26;
  owner.velocity = { x: 2.6, y: 0 };
  sim.tick++;
  const after = api.predictSimulationBall(before, .1);
  Object.assign(ball, after);
  const contact = api.earliestSimulationBallContact(sim, { before, after });
  assert.equal(contact.player.id, rival.id);
  assert.equal(contact.fraction, 0);
});

for (const direction of [-1, 1]) for (const [where, ball] of [['behind him', { ahead: -0.4, beside: 0 }], ['beside him', { ahead: 0.17, beside: 0.36 }]]) for (const opponent of [false, true]) {
  test(`${opponent ? 'an opponent' : 'his man'} who has stopped a pass ${where} takes the ball along, direction ${direction}`, () => {
    const { api, sim, game, owner } = acceleratingCarrier(direction, false, { opponent, ball });
    let behind = 0;
    for (let step = 0; step < 20; step++) {
      api.stepDerby(game, {});
      behind = Math.max(behind, (owner.position.x - sim.ball.position.x) * direction);
    }
    assert.ok((owner.position.x - direction * 10) * direction > 4, 'he runs on');
    assert.ok(behind < 0.6, `the ball is left ${behind.toFixed(2)} m behind him`);
  });
}
