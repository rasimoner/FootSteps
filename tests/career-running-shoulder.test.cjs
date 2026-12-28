const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function challenge({ speed = 4, angle = 'side', strength = 99, towards = 1 } = {}) {
  const { api, run } = loadGame({ quiet: true });
  run("S=fresh();init();S.matchSalt=73;startMatch();setMatchView('3d');");
  const sim = api.M.simulation;
  for (let tick = 0; tick < 30; tick++) api.advanceExperimentalPlayback(.1,{ maxSteps: 1 });
  spreadPlayers(sim);
  const [home, away] = sim.teams, defender = home.players.at(-1), carrier = away.players.at(-1);
  const position = angle === 'behind' ? { x: 4.15, y: -9 } : { x: 4.96, y: angle === 'far' ? -11 : -9.66 };
  runner(defender, { position, speed: towards * speed, strength });
  runner(carrier, { position: { x: 5, y: -9 }, speed: towards * (angle === 'head-on' ? -3 : 3), strength: 40 });
  api.placeSimulationBall(sim, { position: { x: 5.1, y: -9 }, teamId: away.id, ownerId: carrier.id });
  const game = api.careerControl(api.M);
  Object.assign(game, { manual: true, defending: true, selectedId: defender.id, switchAt: sim.time + 2 });
  return { api, sim, defender, carrier, step: (action, run = false, footOnly = false) => api.stepDerby(game, { action, x: towards, run, footOnly }) };
}

function spreadPlayers(sim) {
  for (const [side, team] of sim.teams.entries()) {
    for (const [index, player] of team.players.entries()) player.position = { x: -30 + side * 40, y: -24 + index * 4 };
  }
}

function runner(player, { position, speed, strength }) {
  Object.assign(player, { position, velocity: { x: speed, y: 0 }, heading: speed < 0 ? Math.PI : 0,
    target: { x: speed < 0 ? -25 : 25, y: position.y } });
  player.attributes.strength = strength;
}

function shoulder({ sim, defender }) {
  return sim.events.find(e => e.type === 'duel' && e.kind === 'shoulder' && e.fromId === defender.id);
}

// One tap puts his shoulder in; then the two run on side by side until one of them is in front.
function runItOut(fixture, step = fixture.step) {
  let strides = 0;
  for (; strides < 12 && !shoulder(fixture); strides++) step(strides ? undefined : 'tackle');
  return strides;
}

test('one defensive attack-button tap while running creates one clean shoulder duel', () => {
  const fixture = challenge();
  runItOut(fixture);
  const event = shoulder(fixture);
  assert.equal(event?.toId, fixture.carrier.id);
  assert.equal(event.success, true);
  assert.equal(fixture.defender.duel.tackle, null);
  assert.equal(fixture.sim.events.some(e => e.type === 'foul'), false);
  fixture.step('tackle');
  assert.equal(fixture.sim.events.filter(e => e.kind === 'shoulder' && e.fromId === fixture.defender.id).length, 1);
});

test('a won shoulder leaves the ball loose, and it is his once his boot is on it', () => {
  const fixture = challenge(), { sim, defender, carrier, step } = fixture;
  runItOut(fixture);
  assert.equal(sim.ball.ownerId, null, 'nobody has it at the moment of the shoulder');
  assert.equal(sim.ball.teamId, carrier.teamId);
  for (let tick = 0; tick < 8 && sim.ball.ownerId == null; tick++) step();
  assert.equal(sim.ball.ownerId, defender.id);
  assert.ok(sim.events.some(event => event.type === 'firstTouch' && event.toId === defender.id), 'he takes it with a touch');
});

test('a stronger carrier can hold the ball instead of yielding a guaranteed steal', () => {
  const fixture = challenge({ strength: 10 });
  runItOut(fixture);
  assert.equal(shoulder(fixture)?.success, false);
  assert.notEqual(fixture.sim.ball.ownerId, fixture.defender.id);
});

for (const angle of ['behind','head-on','far']) {
  test(`running into an ineligible angle or range (${angle}) does not launch a foot or shoulder tackle`, () => {
    const fixture = challenge({ angle });
    fixture.step('tackle');
    assert.equal(shoulder(fixture), undefined);
    assert.equal(fixture.defender.duel.tackle, null);
  });
}

test('at walking speed, even with sprint newly held, D still uses the existing foot tackle', () => {
  const fixture = challenge({ speed: 1.35 });
  fixture.step('tackle', true);
  assert.equal(shoulder(fixture), undefined);
  assert.equal(fixture.defender.duel.tackle?.kind, 'standing');
});

test('sliding and pressure keep their separate controls', () => {
  const pressing = challenge();
  pressing.step('press');
  assert.equal(shoulder(pressing), undefined);
  assert.equal(pressing.defender.duel.tackle, null);
  const sliding = challenge();
  sliding.step('slide');
  assert.equal(shoulder(sliding), undefined);
  assert.equal(sliding.defender.duel.tackle?.kind, 'sliding');
});

test('a short mobile defense tap uses the foot even when already running', () => {
  const fixture = challenge();
  fixture.step('tackle', false, true);
  assert.equal(shoulder(fixture), undefined);
  assert.equal(fixture.defender.duel.tackle?.kind, 'standing');
});

test('an autonomous defender can use the same side-by-side shoulder challenge', () => {
  const fixture = challenge(), { api, sim, defender } = fixture;
  for (const player of sim.teams.flatMap(team=>team.players)) player.nextDecisionTick=Infinity;
  defender.role='press'; defender.duel.nextPlanTick=0; defender.duel.nextTackleTick=0;
  runItOut(fixture, () => api.stepSimulation(sim));
  assert.equal(shoulder(fixture)?.success,true);
  for (let tick = 0; tick < 8 && sim.ball.ownerId == null; tick++) api.stepSimulation(sim);
  assert.equal(sim.ball.ownerId,defender.id);
  assert.equal(sim.events.some(e=>e.type==='foul'),false);
});

const holderOf = ({ sim: { ball } }) => ball.ownerId ?? ball.carry?.playerId;
const isRunning = ({ sim }) => !!sim.defending.shoulderRun;
const metresApart = ({ defender, carrier }) => Math.hypot(defender.position.x - carrier.position.x, defender.position.y - carrier.position.y);

test('they run shoulder to shoulder for a few strides before one of them has it, the longer the more even they are', () => {
  const uneven = challenge({ strength: 99 }), even = challenge({ strength: 42 });
  const [short, long] = [uneven, even].map(fixture => {
    let steps = 0;
    fixture.step('tackle');
    for (; isRunning(fixture) && steps < 15; steps++) {
      assert.ok(metresApart(fixture) < 1.3 && metresApart(fixture) > 0.35, `they are ${metresApart(fixture).toFixed(2)} m apart`);
      fixture.step();
    }
    return steps;
  });
  assert.ok(short >= 3, `it is over after ${short} steps`);
  assert.ok(long > short, `${long} steps between equals, ${short} with a stronger man`);
});

test('the loser needs a moment to find his balance, and the winner has the ball meanwhile', () => {
  for (const [strength, wins] of [[99, 'defender'], [10, 'carrier']]) {
    const fixture = challenge({ strength });
    runItOut(fixture);
    const winner = fixture[wins], loser = fixture[wins === 'defender' ? 'carrier' : 'defender'];
    assert.equal(loser.duel.unsteady?.kind, 'outmuscled');
    assert.equal(winner.duel.unsteady, undefined);
    assert.equal(shoulder(fixture).slowedId, loser.id);
    for (let step = 0; step < 4; step++) fixture.step();
    assert.equal(holderOf(fixture), winner.id, `the ${wins} has it`);
  }
});

test('on the run he comes up to the man on the ball from two steps away, and they lean on each other', () => {
  const fixture = challenge({ strength: 42, towards: -1 }); // towards the goal he attacks: he does not turn round
  fixture.defender.position.y = -10.7;
  fixture.sim.ownerDecision.forcedPlayerId = fixture.carrier.id; // he runs on with the ball: a pass would end it
  fixture.step('tackle');
  const apart = [];
  for (; isRunning(fixture) && apart.length < 25; fixture.step()) {
    apart.push(metresApart(fixture));
    fixture.carrier.velocity = { x: -3, y: 0 };
  }
  assert.ok(apart[0] > 1.4, `he starts ${apart[0]?.toFixed(2)} m away`);
  assert.ok(apart.filter(metres => metres < 0.62).length >= 4, `they are ${apart.map(metres => metres.toFixed(2)).join(' ')} m apart`);
});

test('a man who is hurt in the middle of it takes the struggle with him', () => {
  for (const side of ['defender', 'carrier']) {
    const fixture = challenge({ strength: 42 }), { api, sim } = fixture;
    fixture.step('tackle');
    api.injureSimulationPlayer(sim, { playerId: fixture[side].id, cause: 'contact' });
    api.finishOwnedBallShoulder(sim);
    assert.equal(isRunning(fixture), false, `the ${side} is gone`);
    assert.equal(shoulder(fixture), undefined);
  }
});

test('one who turns away with the ball has got out of it: nobody wins', () => {
  const fixture = challenge(), { carrier } = fixture;
  fixture.step('tackle');
  assert.ok(isRunning(fixture));
  Object.assign(carrier, { velocity: { x: 0, y: 3 }, heading: Math.PI / 2 });
  fixture.step();
  assert.equal(isRunning(fixture), false);
  assert.equal(shoulder(fixture), undefined);
  assert.equal(holderOf(fixture), carrier.id);
});
