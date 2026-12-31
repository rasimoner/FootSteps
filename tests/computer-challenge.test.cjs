const test = require('node:test');
const assert = require('node:assert/strict');
const { defendingSide } = require('./support/defending-side.cjs');

const BOTH = [0, 1], name = side => side ? 'the opponent' : 'the user\'s team';
const SURE = { tackling: 95, positioning: 95, composure: 95 }, POOR = { tackling: 45, positioning: 45, composure: 45 };

/* A man stands with the ball so many metres from their goal, and one of them comes up to him: `ahead` metres before him, `aside` metres to his side. The
   ball lies `ballAhead` metres before him and `ballAside` beside him. Nobody moves; only time goes by. */
function faceToFace({ side = 1, metres = 45, ahead = 1.2, aside = 0, ballAhead = 0.5, ballAside = 0, skills = SURE } = {}) {
  const scene = defendingSide({ side, ball: [metres, 0] }), { api, simulation, carrier, by, at } = scene, defender = scene.place(by('LCM'), at(metres - ahead, aside));
  Object.assign(defender.attributes, skills);
  Object.assign(defender, { role: 'press', heading: Math.atan2(carrier.position.y - defender.position.y, carrier.position.x - defender.position.x) });
  api.placeSimulationBall(simulation, { teamId: carrier.teamId, ownerId: carrier.id, position: at(metres - ballAhead, ballAside) });
  const wait = ticks => {
    for (let tick = 0; tick < ticks && !defender.duel.tackle; tick++) { simulation.tick++; api.prepareSimulationDefenders(simulation); }
    return defender.duel.tackle?.kind ?? null;
  };
  return { ...scene, defender, wait };
}

for (const side of BOTH) test(`he waits until he is sure that the ball lies free before him, and puts his foot in then (${name(side)})`, () => {
  const { defender, wait } = faceToFace({ side });
  assert.equal(wait(1), null, 'not at first sight');
  assert.equal(defender.motionMode, 'jockey');
  assert.equal(wait(5), 'standing');
});

for (const side of BOTH) test(`a ball behind the other man's legs, or one he would only get from the back, he leaves alone (${name(side)})`, () => {
  assert.equal(faceToFace({ side, ballAhead: -0.4 }).wait(20), null, 'the legs are in the way');
  assert.equal(faceToFace({ side, ahead: -1.2 }).wait(20), null, 'from the back');
});

for (const side of BOTH) test(`he does not swing at a ball that is gone before his foot gets there (${name(side)})`, () => {
  const { simulation, carrier, defender, wait } = faceToFace({ side });
  const strike = { playerId: carrier.id, action: 'pass', contactAt: 0 };
  for (let tick = 0; tick < 10; tick++) {
    Object.assign(strike, { contactAt: simulation.time + 0.1 });
    simulation.ball.strike = strike;
    wait(1);
  }
  assert.equal(defender.duel.tackle, null);
  delete simulation.ball.strike;
  assert.equal(wait(6), 'standing', 'once the leg is down again he does');
});

test('a ball that is covered again in between he has to see anew', () => {
  const { api, simulation, carrier, at, wait } = faceToFace(), showBall = ballAhead => api.placeSimulationBall(simulation, { teamId: carrier.teamId, ownerId: carrier.id, position: at(45 - ballAhead, 0) });
  assert.equal(wait(1), null);
  showBall(-0.4);
  assert.equal(wait(5), null);
  showBall(0.5);
  assert.equal(wait(1), null);
  assert.equal(wait(5), 'standing');
});

test('a poor defender takes longer to be sure, and puts his foot in where a good one waits', () => {
  const ticksUntil = skills => { const { wait } = faceToFace({ skills }); let ticks = 0; while (ticks < 20 && !wait(1)) ticks++; return ticks; };
  assert.ok(ticksUntil(POOR) > ticksUntil(SURE), `${ticksUntil(POOR)} steps against ${ticksUntil(SURE)}`);
  const halfCovered = { ahead: -0.2, aside: 1.15, ballAhead: 0.05, ballAside: 0.2 };
  assert.equal(faceToFace({ ...halfCovered, skills: POOR }).wait(20), 'standing');
  assert.equal(faceToFace({ ...halfCovered, skills: SURE }).wait(20), null);
});

/* A ball that has been pushed ahead rolls by him so many metres `aside`, too far for his foot now. */
function rollingBy({ side, metres, legsAway, aside }) {
  const scene = faceToFace({ side, metres, ahead: 2.6, aside: 0 }), { simulation, carrier, defender, at, team } = scene;
  const ball = at(metres - 1, 0.1), run = { x: -5 * team.direction, y: 0 };
  Object.assign(carrier, { position: at(metres + legsAway, 0.2), velocity: { ...run } });
  Object.assign(simulation.ball, { ownerId: null, excludedId: carrier.id, position: ball, velocity: { x: run.x * 0.6, y: 0 }, carry: { playerId: carrier.id, teamId: carrier.teamId, touchTick: simulation.tick } });
  const position = at(metres - (aside ? 1.8 : 3), 0.1 + aside);
  // He is on his way there.
  Object.assign(defender, { position, velocity: { x: 0, y: aside && at(0, -4).y }, heading: Math.atan2(ball.y - position.y, ball.x + run.x * 0.15 - position.x) });
  return scene;
}

for (const side of BOTH) test(`he slides only at a ball that his leg gets to, well clear of the other man (${name(side)})`, () => {
  assert.equal(rollingBy({ side, metres: 45, legsAway: 2.2, aside: 1.9 }).wait(1), 'sliding');
  assert.equal(rollingBy({ side, metres: 45, legsAway: -0.6, aside: 1.9 }).wait(1), null, 'the other man is there with it');
  assert.equal(rollingBy({ side, metres: 45, legsAway: 2.2, aside: 0 }).wait(1), null, 'it comes to his feet');
  assert.equal(faceToFace({ side, ahead: 2.4 }).wait(10), null, 'he stands before him and stays there');
});
