const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { plain } = require('./support/lab.cjs');

function career({ fixture = 0, view = '3d', manual = false, instruction = 'Geniş oyna' } = {}) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=73;S.fixture=${fixture};S.instructions[14]=${JSON.stringify(instruction)};startMatch();setMatchView("${view}");setCareerControl(M,${manual},()=>({}))`);
  if (fixture === 1) game.api.M.simulation.teams.forEach(team => { team.direction *= -1; });
  return game;
}

function actor(game, id) {
  return game.api.M.simulation.teams.find(team => team.id === 'user').players.find(player => player.id === id);
}

function replaceWinger(game) {
  game.run('setSubOut(9)');
  assert.equal(game.api.doSub(14), true);
  assert.ok(actor(game, 14));
  assert.equal(actor(game, 9), undefined);
}

function wingerTarget(game, manual) {
  const { api } = game, sim = api.M.simulation, session = api.careerControl(api.M);
  const owner = actor(game, 12), direction = session.team.direction;
  for (const team of sim.teams) for (const [index, player] of team.players.entries()) {
    player.position = { x: (team.id === 'user' ? -20 : 20) * direction, y: (index - 5) * 3 };
    player.nextDecisionTick = 0;
  }
  owner.position = { x: -8 * direction, y: 0 };
  api.placeSimulationBall(sim, { position: { ...owner.position }, teamId: 'user', ownerId: owner.id });
  api.forceSimulationDribble(sim, owner.id);
  Object.assign(session, { manual, selectedId: owner.id, waiting: null });
  api.resumeSimulation(sim);
  for (let step = 0; step < 8; step++) api.stepDerby(session, manual ? { x: direction, y: 0, run: true } : {});
  return Math.abs(actor(game, 14).target.y);
}

for (const fixture of [0, 1]) for (const { view, manual } of [{ view: '2d', manual: false }, { view: '3d', manual: false }, { view: '3d', manual: true }]) {
  test(`substitute uses own saved instruction in fixture ${fixture}, ${view} ${manual ? 'player' : 'manager'}`, () => {
    const wide = career({ fixture, view, manual });
    const inside = career({ fixture, view, manual, instruction: 'İçe kat et' });
    wide.api.commandSimulationInstruction(wide.api.M.simulation, { teamId: 'user', playerId: 9, key: 'inside' });
    replaceWinger(wide);
    replaceWinger(inside);
    assert.equal(actor(wide, 14).instruction, 'wide');
    assert.equal(actor(inside, 14).instruction, 'inside');
    assert.ok(wingerTarget(wide, manual) > wingerTarget(inside, manual) + 3, 'actual off-ball targets differ');
  });
}

test('a pending substitute carries the instruction across a real save and only enters at a stoppage', () => {
  const game = career(), { api } = game, sim = api.M.simulation;
  api.placeSimulationBall(sim, { teamId: 'user', position: { x: 0, y: 0 } });
  api.queueExperimentalSubstitution({ outId: 9, inId: 14 });
  assert.equal(actor(game, 14), undefined);
  assert.ok(actor(game, 9));
  assert.equal(sim.commands.substitutions[0].player.instruction, 'wide');
  api.save();
  const reopened = loadGame({ storage: game.storage, quiet: true });
  const resumed = reopened.api.M.simulation;
  assert.equal(resumed.commands.substitutions[0].player.instruction, 'wide');
  reopened.api.beginSimulationRestart(resumed, { kind: 'throwIn', teamId: 'user', position: { x: 0, y: 34 } });
  reopened.api.applySimulationCommands(resumed);
  assert.equal(actor(reopened, 14).instruction, 'wide');
  assert.equal(actor(reopened, 9), undefined);
});

test('injury substitution transmits the career alias, not the injured player instruction', () => {
  const game = career(), { api } = game;
  game.run('S.instructions[4]="Pozisyonunu kor";commandSimulationInstruction(M.simulation,{teamId:"user",playerId:2,key:"press"});injureSimulationPlayer(M.simulation,{playerId:2,cause:"contact"});synchronizeExperimentalMatch()');
  api.queueExperimentalSubstitution({ outId: 2, inId: 4 });
  assert.equal(actor(game, 4).instruction, 'stay');
  assert.equal(api.M.requiredSubstitution, null);
  assert.equal(actor(game, 2), undefined);
});

test('an unassigned substitute remains balanced instead of inheriting the outgoing order', () => {
  const game = career({ instruction: 'Dengeli' });
  game.api.commandSimulationInstruction(game.api.M.simulation, { teamId: 'user', playerId: 9, key: 'inside' });
  replaceWinger(game);
  assert.ok(!actor(game, 14).instruction || actor(game, 14).instruction === 'balanced');
});

test('explicit simulation replacement instructions apply equally to the opponent and reject invalid keys', () => {
  const game = career(), { api } = game, sim = api.M.simulation;
  const opponent = sim.teams.find(team => team.id === 'opponent'), outgoing = opponent.players.find(player => player.slot === 'RB');
  const incoming = { id: 'new-fullback', number: 99, attributes: plain(outgoing.attributes), instruction: 'overlap' };
  assert.throws(() => api.requestSimulationSubstitution(sim, { teamId: 'opponent', outId: outgoing.id, player: { ...incoming, instruction: 'not-a-key' } }), /instruction/i);
  api.requestSimulationSubstitution(sim, { teamId: 'opponent', outId: outgoing.id, player: incoming });
  api.applySimulationCommands(sim);
  assert.equal(opponent.players.find(player => player.id === incoming.id).instruction, 'overlap');
});

test('an incompatible non-alias order falls back to the actual destination role like the starting eleven', () => {
  const game = career();
  game.api.queueExperimentalSubstitution({ outId: 2, inId: 14 });
  assert.equal(actor(game, 14).slot, 'LCB');
  assert.ok(!actor(game, 14).instruction || actor(game, 14).instruction === 'balanced');
  assert.equal(game.api.orderKey(game.api.S.players.find(player => player.id === 14)), 'balanced');
});

test('a new in-match order can override the substitute’s own saved instruction', () => {
  const game = career();
  replaceWinger(game);
  game.api.setMatchOrder(14, 'inside');
  assert.equal(actor(game, 14).instruction, 'inside');
  assert.equal(game.api.S.instructions[14], 'Geniş oyna');
});
