const test = require('node:test');
const assert = require('node:assert/strict');
const { labFixture, loadNativeLab, plain } = require('./support/lab.cjs');

function replacement(input, id = 'bench-1') {
  return { ...plain(input.teams[0].players.at(-1)), id, number: 19 };
}

test('a substitution waits for a football stoppage, replaces the slot and cannot replace a sent-off player', () => {
  const { api, input, simulation } = labFixture();
  simulation.match.phase = 'playing';
  const out = simulation.teams[0].players.at(-1);
  api.requestSimulationSubstitution(simulation, { teamId: 'home', outId: out.id, player: replacement(input) });
  assert.ok(simulation.teams[0].players.includes(out));
  api.applySimulationCommands(simulation);
  assert.ok(simulation.teams[0].players.includes(out));
  simulation.match.phase = 'half';
  api.applySimulationCommands(simulation);
  assert.equal(simulation.teams[0].players.length, 11);
  assert.equal(simulation.teams[0].players.at(-1).id, 'bench-1');
  assert.equal(simulation.events.at(-1).type, 'substitution');
  const dismissed = simulation.teams[0].players[2];
  dismissed.sentOff = true;
  assert.throws(() => api.requestSimulationSubstitution(simulation, { teamId: 'home', outId: dismissed.id, player: replacement(input, 'bench-2') }), /sent.off/i);
});

test('a substitution can be withdrawn until a stoppage makes it', () => {
  const { api, input, simulation } = labFixture();
  const [stays, leaves] = simulation.teams[0].players.slice(-2);
  api.requestSimulationSubstitution(simulation, { teamId: 'home', outId: stays.id, player: replacement(input) });
  api.requestSimulationSubstitution(simulation, { teamId: 'home', outId: leaves.id, player: replacement(input, 'bench-2') });
  api.withdrawSimulationSubstitution(simulation, { teamId: 'home', outId: stays.id });
  assert.equal(simulation.events.at(-1).type, 'substitutionWithdrawn');
  assert.deepEqual([simulation.events.at(-1).fromId, simulation.events.at(-1).tick], [stays.id, simulation.tick]);
  simulation.referee.stoppage = { kind: 'test' };
  api.applySimulationCommands(simulation);
  const ids = simulation.teams[0].players.map(player => player.id);
  assert.ok(ids.includes(stays.id) && !ids.includes(leaves.id) && ids.includes('bench-2'));
  assert.throws(() => api.withdrawSimulationSubstitution(simulation, { teamId: 'home', outId: leaves.id }), /withdraw/i);
});

test('tactics and formation affect only the named team and record the exact application step', () => {
  const { api, simulation } = labFixture();
  const away = plain(simulation.teams[1]);
  api.commandSimulationTactics(simulation, { teamId: 'home', tactics: { press: 'Yüksek', width: 'Dar', tempo: 'Yüksek' }, formation: '4-4-2' });
  assert.equal(simulation.teams[0].formation, '4-4-2');
  assert.equal(simulation.teams[0].tactics.press, 'Yüksek');
  assert.deepEqual(plain(simulation.teams[1]), away);
  assert.equal(simulation.events.at(-1).tick, simulation.tick);
  assert.throws(() => api.commandSimulationTactics(simulation, { teamId: 'home', tactics: { tempo: 'INVALID' } }), /tactic|tempo/i);
});

test('pause freezes every step, and resume is an explicit logged command', () => {
  const { api, simulation } = labFixture();
  api.pauseSimulation(simulation);
  const tick = simulation.tick;
  api.advanceSimulation(simulation, { seconds: 20 });
  assert.equal(simulation.tick, tick);
  api.resumeSimulation(simulation);
  api.stepSimulation(simulation);
  assert.equal(simulation.tick, tick + 1);
  assert.ok(simulation.events.some(event => event.type === 'pause'));
});

test('individual instructions name their player and implemented behaviour is explicitly logged as effective', () => {
  const { api, simulation } = labFixture();
  const player = simulation.teams[0].players.at(-1);
  api.commandSimulationInstruction(simulation, { teamId: 'home', playerId: player.id, key: 'shoot' });
  assert.equal(player.instruction, 'shoot');
  assert.equal(simulation.events.at(-1).effective, true);
  api.commandSimulationInstruction(simulation, { teamId: 'home', playerId: player.id, key: 'overlap' });
  assert.equal(simulation.events.at(-1).effective, true);
});

test('contact injuries withdraw the victim and stop play; a replacement restores only that missing slot', () => {
  const { api, input, simulation } = labFixture();
  const victim = simulation.teams[0].players.at(-1);
  api.injureSimulationPlayer(simulation, { playerId: victim.id, cause: 'contact' });
  assert.equal(simulation.teams[0].players.length, 10);
  assert.equal(simulation.referee.stoppage.kind, 'injury');
  api.requestSimulationSubstitution(simulation, { teamId: 'home', outId: victim.id, player: replacement(input) });
  api.applySimulationCommands(simulation);
  assert.equal(simulation.teams[0].players.length, 11);
  assert.equal(simulation.events.filter(event => event.type === 'injury').length, 1);
});

test('distance, sprinting and contact consume fitness and update movement capacity', () => {
  const { api, simulation } = labFixture();
  const player = simulation.teams[0].players.at(-1);
  simulation.workload.enabled = true;
  player.velocity = { x: 7, y: 0 };
  player.gait = 'sprint';
  const speed = player.limits.maxSpeed;
  for (let step = 0; step < 100; step++) api.consumeSimulationFitness(simulation);
  assert.ok(player.attributes.fitness < 100);
  assert.ok(player.limits.maxSpeed < speed);
  assert.ok(player.workload.distanceMetres > 60);
});

test('a JSON round trip preserves the RNG, chase cache and pending commands through the final whistle', async () => {
  const api = await loadNativeLab(['createSimulation', 'createLabScenario', 'stepSimulation', 'snapshotSimulation', 'restoreSimulation', 'requestSimulationSubstitution']);
  const original = api.createSimulation(api.createLabScenario({ seed: 16 }));
  for (let tick = 0; tick < 27113; tick++) api.stepSimulation(original);
  const incoming = { ...structuredClone(original.teams[0].players.at(-1)), id: 'bench-1', number: 19 };
  api.requestSimulationSubstitution(original, { teamId: 'home', outId: original.teams[0].players.at(-1).id, player: incoming });
  const restored = api.restoreSimulation(JSON.parse(JSON.stringify(api.snapshotSimulation(original))));
  while (original.match.phase !== 'ended') api.stepSimulation(original);
  while (restored.match.phase !== 'ended') api.stepSimulation(restored);
  assert.deepEqual(api.snapshotSimulation(restored), api.snapshotSimulation(original));
});

test('a substitution that removes the chosen pass receiver cancels the pass instead of crashing the owner', () => {
  const { api, input, simulation } = labFixture();
  for (let tick = 0; tick < 4000 && !(simulation.ownerDecision.selected === 'pass' && simulation.passing.selected); tick++) api.stepSimulation(simulation);
  const receiverId = simulation.passing.selected?.toId;
  assert.ok(receiverId, 'the fixture never chose a pass');
  const receiver = simulation.teams.flatMap(team => team.players).find(player => player.id === receiverId);
  api.requestSimulationSubstitution(simulation, { teamId: receiver.teamId, outId: receiverId, player: { ...replacement(input, 'bench-receiver'), id: 'bench-receiver' } });
  simulation.referee.stoppage = { kind: 'test' };
  api.applySimulationCommands(simulation);
  simulation.referee.stoppage = null;
  assert.notEqual(simulation.passing.selected?.toId, receiverId);
  for (let tick = 0; tick < 50; tick++) api.stepSimulation(simulation);
});

test('a ball owner replaced during a stoppage cannot leave an invalid live owner', () => {
  const { api, input, simulation } = labFixture({ seed: 73 });
  const team = simulation.teams[0], outgoing = team.players.at(-1);
  api.placeSimulationBall(simulation, { position: { ...outgoing.position }, teamId: team.id, ownerId: outgoing.id });
  simulation.referee.stoppage = { kind: 'test' };
  api.requestSimulationSubstitution(simulation, { teamId: team.id, outId: outgoing.id, player: replacement(input) });
  api.applySimulationCommands(simulation);
  assert.equal(simulation.ball.ownerId, null);
  simulation.referee.stoppage = null;
  assert.doesNotThrow(() => api.stepSimulation(simulation));
});
