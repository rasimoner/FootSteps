const test = require('node:test');
const assert = require('node:assert/strict');
const { createBodyDuel, stand, running, runInto, STEP_SECONDS } = require('./support/body-duel.cjs');

/* A push or a boot against the legs takes a man as badly as it is hard, a tackle at nothing carries the one who made it past
   the ball, and only a push in the back of a man on the ball is a foul. */
const kindOf = ({ duel }) => duel.unsteady?.kind ?? null;

// A runner goes into a man who stands, from `angle` round him (0 is his front), and everybody feels what comes of it.
function runIntoMan({ speed, angle = Math.PI, strength = 80, weight = 78, gait = 'sprint', hasBall = true }) {
  const { api, simulation, home: [victim], away: [runner] } = createBodyDuel(), from = { x: 2 * Math.cos(angle), y: 2 * Math.sin(angle) };
  stand(victim, { x: 0, y: 0 });
  Object.assign(victim, { heading: 0, weight: 74 });
  running(runner, { from, to: { x: -10 * from.x, y: -10 * from.y }, speed, strength, weight });
  runner.gait = gait;
  api.placeSimulationBall(simulation, hasBall ? { position: { x: 0.4, y: 0 }, teamId: victim.teamId, ownerId: victim.id } : { position: { x: 20, y: 20 }, teamId: victim.teamId, ownerId: null });
  const events = simulation.events.length, seen = new Set();
  for (let step = 0; step < 12 && !simulation.referee.stoppage; step++) {
    runInto(api, simulation, { men: [victim, runner], seconds: STEP_SECONDS });
    api.finishSimulationPushes(simulation);
    seen.add(kindOf(victim));
  }
  return { api, simulation, victim, runner, seen: [...seen].filter(Boolean), fouls: simulation.events.slice(events).filter(({ type }) => type === 'foul') };
}

test('the harder the push the worse it takes him: he keeps his feet, goes down on one knee or falls', () => {
  const fromTheSide = push => runIntoMan({ angle: Math.PI / 2, ...push }).seen;
  assert.deepEqual(fromTheSide({ speed: 1.5, gait: 'walk' }), [], 'nor does he when he is leant on for long');
  assert.deepEqual(fromTheSide({ speed: 4.5, gait: 'run', strength: 40, weight: 66 }), ['knee']);
  assert.equal(fromTheSide({ speed: 9, strength: 99, weight: 95 }).at(-1), 'fall');
});

test('who goes down leaves the ball where it is, and gets up again', () => {
  const { api, simulation, victim } = runIntoMan({ speed: 9, angle: 0, strength: 99, weight: 95 });
  assert.equal(victim.duel.state, 'grounded');
  assert.equal(simulation.ball.ownerId, null);
  assert.equal(simulation.ball.excludedId, victim.id);
  for (let step = 0; step < 25; step++) { simulation.tick++; api.recoverSimulationDefender(simulation, victim); }
  assert.equal(victim.duel.state, 'idle');
  assert.equal(kindOf(victim), null);
});

test('a push in the back of the man on the ball is a foul, a shoulder from the side is not', () => {
  const behind = runIntoMan({ speed: 5 });
  assert.equal(behind.fouls.length, 1, 'one foul, however long he is pushed');
  assert.deepEqual([behind.fouls[0].kind, behind.fouls[0].fromId], ['push', behind.runner.id]);
  assert.equal(runIntoMan({ speed: 5, angle: Math.PI / 2 }).fouls.length, 0);
  assert.equal(runIntoMan({ speed: 5, angle: 0 }).fouls.length, 0);
});

test('away from the ball, and for one who backs into a man who stands there, it is no foul', () => {
  assert.equal(runIntoMan({ speed: 5, hasBall: false }).fouls.length, 0);
  const { api, simulation, home: [carrier], away: [rival] } = createBodyDuel();
  stand(rival, { x: -1.2, y: 0 });
  running(carrier, { from: { x: 0, y: 0 }, to: { x: -8, y: 0 }, speed: 3 });
  carrier.heading = 0;
  carrier.motionMode = 'strike';
  api.placeSimulationBall(simulation, { position: { x: 0.4, y: 0 }, teamId: carrier.teamId, ownerId: carrier.id });
  for (let step = 0; step < 6; step++) { runInto(api, simulation, { men: [carrier, rival], seconds: STEP_SECONDS }); api.finishSimulationPushes(simulation); }
  assert.equal(simulation.events.some(({ type }) => type === 'foul'), false);
});

function tackle({ kind = 'standing', speed, to, from = { x: 0.9, y: 0.9 } }) {
  const { api, simulation, home: [victim], away: [defender] } = createBodyDuel();
  stand(victim, { x: 0, y: 0 });
  stand(defender, from);
  victim.heading = 0;
  api.placeSimulationBall(simulation, { position: { x: 3, y: 3 }, teamId: victim.teamId, ownerId: null });
  api.resolveSimulationTackle(simulation, { defenderId: defender.id, victimId: victim.id, kind, from, to, speed });
  return { api, simulation, victim, defender };
}

test('a tackle at nothing has him stumble for a moment: he is slower until he has found his feet', () => {
  const { api, simulation, victim, defender } = tackle({ speed: 8, to: { x: 1.8, y: 1.8 } });
  assert.equal(kindOf(defender), 'lunge');
  assert.equal(kindOf(victim), null);
  Object.assign(defender, { target: { x: 25, y: 0.9 }, heading: 0, gait: 'sprint', motionMode: null });
  const speeds = [];
  for (let step = 0; step < 25; step++) {
    simulation.tick++;
    api.recoverSimulationDefender(simulation, defender);
    api.integrateSimPlayer(defender, null);
    speeds.push(Math.hypot(defender.velocity.x, defender.velocity.y));
  }
  assert.ok(Math.max(...speeds.slice(0, 4)) <= defender.limits.maxSpeed * 0.5, 'at first he hardly gets away');
  assert.ok(speeds.at(-1) > defender.limits.maxSpeed * 0.75, 'then he runs as he always does');
});

test('a late boot on the legs is a foul, and puts him down as hard as it comes', () => {
  const late = speed => tackle({ speed, to: { x: -0.2, y: -0.2 } });
  for (const [speed, kind] of [[7.5, null], [9, 'knee'], [11, 'fall']]) {
    const { simulation, victim } = late(speed);
    assert.equal(kindOf(victim), kind);
    assert.ok(simulation.events.some(({ type, noBallChance }) => type === 'foul' && noBallChance), 'the ball had long gone');
  }
  assert.equal(kindOf(tackle({ kind: 'sliding', speed: 8.5, to: { x: -0.2, y: -0.2 } }).victim), 'fall');
});

test('a poke that only just gets there toes the ball away; he has it when his foot gets round it', () => {
  const poke = metres => {
    const { api, simulation, home: [victim], away: [defender] } = createBodyDuel();
    stand(victim, { x: 0, y: 0 });
    stand(defender, { x: 0.4, y: metres });
    api.placeSimulationBall(simulation, { position: { x: 0.4, y: 0 }, teamId: victim.teamId, ownerId: victim.id });
    api.resolveSimulationTackle(simulation, { defenderId: defender.id, victimId: victim.id, kind: 'standing', from: { x: 0.4, y: metres }, to: { x: 0.4, y: -0.1 }, speed: 7 });
    return { owner: simulation.ball.ownerId, defender };
  };
  const near = poke(0.8), far = poke(1.1);
  assert.equal(near.owner, near.defender.id);
  assert.equal(far.owner, null);
});

test('what is worse takes the place of what is not, never the other way round', () => {
  const { api, simulation, home: [player] } = createBodyDuel();
  api.loseBalance(simulation, player, { kind: 'knee' });
  api.loseBalance(simulation, player, { kind: 'lunge' });
  assert.equal(kindOf(player), 'knee');
  api.loseBalance(simulation, player, { kind: 'fall' });
  assert.equal(kindOf(player), 'fall');
});

test('the commentary tells a push and a late boot from any other foul', () => {
  const { api } = createBodyDuel(), told = foul => api.careerSimulationCommentary({ type: 'foul', fromId: 4, matchTime: 60, ...foul }, { 4: 'Mert' });
  assert.equal(told({ kind: 'push' }), "1' Mert rakibini arkadan iterek faul yaptı.");
  assert.equal(told({ kind: 'standing', noBallChance: true }), "1' Mert geç kalarak faul yaptı.");
  assert.equal(told({ kind: 'standing' }), "1' Mert faul yaptı.");
});
