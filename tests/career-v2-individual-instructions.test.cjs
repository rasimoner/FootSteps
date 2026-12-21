const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

function scenario({ manual, fixture, key, slot }) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};startMatch()`);
  const { M, careerControl, placeSimulationBall, forceSimulationDribble, stepDerby } = game.api;
  const simulation = M.simulation, control = careerControl(M), user = control.team;
  const direction = user.direction;
  const owner = user.players.find(player => player.slot === 'ST');
  const actor = user.players.find(player => player.slot === slot);
  for (const team of simulation.teams) for (const [index, player] of team.players.entries()) {
    player.position = { x: (team.id === user.id ? -20 : 20) * direction, y: (index - 5) * 3 };
    player.nextDecisionTick = 0;
  }
  owner.position = { x: -8 * direction, y: 0 };
  placeSimulationBall(simulation, { position: { ...owner.position }, teamId: user.id, ownerId: owner.id });
  forceSimulationDribble(simulation, owner.id);
  Object.assign(control, { manual, selectedId: owner.id });
  game.api.commandSimulationInstruction(simulation, { teamId: user.id, playerId: actor.id, key });
  const event = simulation.events.at(-1);
  for (let step = 0; step < 8; step++) stepDerby(control, manual ? { x: direction, y: 0, run: true } : {});
  return { target: { x: actor.target.x * direction, y: actor.target.y }, position: actor.position, effective: event.effective, owner: owner.position };
}

for (const manual of [false, true]) {
  test(`a fullback overlaps or stays back in ${manual ? 'player' : 'manager'} mode`, () => {
    const forward = scenario({ manual, fixture: 0, key: 'overlap', slot: 'RB' });
    const back = scenario({ manual, fixture: 0, key: 'stay', slot: 'RB' });
    assert.equal(forward.effective, true);
    assert.equal(back.effective, true);
    assert.ok(forward.target.x > back.target.x + 5);
    if (manual) assert.deepEqual(forward.owner, back.owner);
  });

  test(`a winger goes wide or cuts in in ${manual ? 'player' : 'manager'} mode`, () => {
    const wide = scenario({ manual, fixture: 1, key: 'wide', slot: 'RW' });
    const inside = scenario({ manual, fixture: 1, key: 'inside', slot: 'RW' });
    assert.equal(wide.effective, true);
    assert.equal(inside.effective, true);
    assert.ok(Math.abs(wide.target.y) > Math.abs(inside.target.y) + 3);
    if (manual) assert.deepEqual(wide.owner, inside.owner);
  });
}

test('each remaining tactical instruction has a concrete target or decision effect', () => {
  const game = loadGame({ quiet: true });
  const api = game.api;
  const team = { direction: 1 };
  const shape = { center: { x: 0, y: 0 }, envelopeLength: 60, envelopeWidth: 64 };
  const target = { x: 0, y: 16 };
  const ball = { x: -12, y: 4 };
  const point = (key, attacking = true) => api.instructedOffBallTarget({ team, shape, ball, player: { instruction: key, anchor: { y: .35 }, position: target } }, target, attacking);
  assert.ok(point('runBehind').x > target.x);
  assert.ok(point('box').x > target.x && point('box').y < target.y);
  assert.ok(point('creator').y < target.y);
  assert.ok(point('free').x > target.x && point('free').y < target.y);
  assert.ok(point('step', false).x > target.x);
  assert.ok(point('press', false).x < target.x && point('press', false).y < target.y);
  assert.ok(api.instructedPassBonus({ instruction: 'riskPass' }, 20) > api.instructedPassBonus({ instruction: 'balanced' }, 20));
  assert.ok(api.instructedPassPreference({ instruction: 'riskPass' }, {}) > 0);
  game.run('S=fresh();init();startMatch();M.simulation.ball.teamId="user"');
  const normal = game.run('(()=>{const t=M.simulation.teams.find(t=>t.id==="user");return simulationKeeperTarget(M.simulation,t).x*t.direction})()');
  game.run('M.simulation.teams.find(t=>t.id==="user").players.find(p=>p.slot==="GK").instruction="sweeper"');
  const sweeper = game.run('(()=>{const t=M.simulation.teams.find(t=>t.id==="user");return simulationKeeperTarget(M.simulation,t).x*t.direction})()');
  assert.ok(sweeper > normal);
});
