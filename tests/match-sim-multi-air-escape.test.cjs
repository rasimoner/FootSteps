const test = require('node:test');
const assert = require('node:assert/strict');
const { airSkillCareer, stepAirSkillCareer, saveAirSkillCareer } = require('./support/air-skill-career.cjs');
const { loadGame } = require('./support/game.cjs');

for (const kind of ['rainbow', 'juggle']) for (const direction of [-1, 1]) for (const manual of [false, true]) {
  test(`${kind} really crosses and clears a normal career defender, ${direction}, ${manual?'player':'manager'}`, () => {
    const fixture = airSkillCareer({ kind, direction, manual });
    const result = observeEscape(fixture);
    assert.ok(result.launch, 'named move actually happened');
    assert.ok(result.crossing?.height > 1.8 && result.crossing.lateral < 1.5, 'ball passed the moving defender while unreachable');
    assert.ok(result.recovered?.gap > .7, 'same attacker regains airborne ball beyond the defender');
    assert.ok(result.grounded?.gap > .5, 'attacker gets the ball down and still has ground beyond defender');
    assert.equal(result.earlyRivalContact, false);
  });
}

function observeEscape(fixture) {
  const result = { earlyRivalContact: false };
  fixture.api.resumeLive();
  for (let tick = 0; tick < 38; tick++) {
    stepAirSkillCareer(fixture, tick);
    observeEscapeTick(fixture, result);
  }
  return result;
}

function observeEscapeTick({ simulation, owner, defender, direction, kind }, result) {
  const ball = simulation.ball;
  result.launch ??= simulation.events.find(event => event.type === 'skill' && event.kind === kind && event.observed === false);
  if (ball.ownerId != null && ball.ownerId !== owner.id) {
    if (!result.grounded) result.earlyRivalContact = true;
    return;
  }
  if (!result.launch) return;
  observeCrossing(result, ball, { defender, direction });
  if (result.crossing && ball.ownerId === owner.id) observeRecovery(result, ball, { gap: (owner.position.x - defender.position.x) * direction, time: simulation.time });
}

function observeCrossing(result, ball, { defender, direction }) {
  if (!result.crossing && ball.height > 1.8 && (ball.position.x - defender.position.x) * direction >= 0) {
    result.crossing = { height: ball.height, lateral: Math.abs(ball.position.y - defender.position.y) };
  }
}

function observeRecovery(result, ball, { gap, time }) {
  result.recovered ??= { gap, time };
  if (ball.height <= .15) result.grounded ??= { gap, time };
}

for (const kind of ['rainbow', 'juggle']) test(`ordinary saved career can replay the same ${kind} escape`, () => {
  const before = airSkillCareer({ kind });
  const saved = saveAirSkillCareer(before);
  const game = loadGame({ quiet: true, storage: new Map([['msv4', saved]]) });
  const { api } = game, simulation = api.M.simulation;
  const owner = simulation.teams[0].players.find(player => player.id === before.owner.id);
  const defender = simulation.teams[1].players.find(player => player.id === before.defender.id);
  const after = observeEscape({ ...before, game, api, simulation, owner, defender, control: api.careerControl(api.M) });
  assert.ok(after.crossing && after.recovered && after.grounded);
});
