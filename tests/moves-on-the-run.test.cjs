const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadGame } = require('./support/game.cjs');
const { runningAt, metresInTime, RUN_SPEED } = require('./support/one-on-one.cjs');
const { momentsOf } = require('../tools/dribble-report/moments.cjs');
const { moveFrom } = require('../tools/dribble-report/moves.cjs');
const { running, ground, minimumAttackX } = require('../src/data/match-sim-skills.json');

/* The moves of the player's man at a defender, done with the swipes of the real buttons. He does them on the run. In time the other one
   puts his weight on the wrong foot and cannot follow; too late he has the ball, too soon he sees through it. */
const VIEW = path.join(__dirname, '..'), UNSEEN_FIXTURES = Array.from({ length: 12 }, (_, index) => 420 + index), distance = (from, to) => Math.hypot(to.x - from.x, to.y - from.y);

const moveOf = ({ simulation }) => simulation.ball.carry?.skill;
const isWrongFooted = ({ duel }) => duel.unsteady?.kind === 'wrongFooted';
const hasIt = ({ simulation, carrier }) => (simulation.ball.ownerId ?? simulation.ball.carry?.playerId) === carrier.id;

function play(game, steps) {
  const seen = [];
  for (let index = 0; index < steps; index++) {
    game.step();
    seen.push({ speed: Math.hypot(game.carrier.velocity.x, game.carrier.velocity.y), fooled: isWrongFooted(game.rival), hasIt: hasIt(game), lostIt: game.simulation.ball.ownerId === game.rival.id });
  }
  return seen;
}

test('a move in time sends the defender the wrong way, and the man is past him with the ball without having stopped', () => {
  for (const kind of ['stepover', 'roulette', 'rainbow', 'dash']) {
    const game = runningAt({ metres: metresInTime(kind) });
    game.swipe(kind);
    const seen = play(game, 22);
    assert.ok(seen.some(({ fooled }) => fooled), `${kind}: he falls for it`);
    assert.ok(Math.min(...seen.map(({ speed }) => speed)) > 0.6 * RUN_SPEED, `${kind}: he runs on, never slower than ${Math.min(...seen.map(({ speed }) => speed)).toFixed(1)} m/s`);
    assert.ok(!seen.some(({ lostIt }) => lostIt) && hasIt(game), `${kind}: the ball stays his`);
    assert.ok((game.carrier.position.x - game.rival.position.x) * game.direction > 0.5, `${kind}: he is past him`);
  }
});

test('the shot he only shapes to take has the defender go for it while he cuts the ball back', () => {
  const game = runningAt({ metres: metresInTime('cruyff') }), { y } = game.carrier.position;
  game.swipe('cruyff');
  const seen = play(game, 4), { side, heading } = moveOf(game);
  assert.ok(seen.some(({ fooled }) => fooled));
  game.touch('stick', 'pointermove', { pointer: 2, x: 50, y: 50 + 50 * Math.sign(side * Math.cos(heading)) });
  play(game, 10);
  assert.ok(hasIt(game) && distance(game.rival.position, game.simulation.ball.position) > 1.2, `he is rid of him by ${distance(game.rival.position, game.simulation.ball.position).toFixed(1)} m`);
  assert.ok(Math.abs(game.carrier.position.y - y) > 1, 'he has gone off to the side');
});

test('too late the defender has the ball, too soon he has seen through it and cuts it off', () => {
  const late = runningAt({ metres: 1.4 });
  late.swipe('stepover');
  assert.ok(play(late, 10).some(({ lostIt }) => lostIt), 'right on top of him he puts his boot in');
  const soon = runningAt({ metres: 5.5 });
  soon.swipe('stepover');
  assert.ok(!play(soon, 8).some(({ fooled }) => fooled), 'far away he does not fall for it');
  const gaps = Array.from({ length: 8 }, () => { soon.step(); return distance(soon.rival.position, soon.simulation.ball.position); });
  assert.ok(Math.min(...gaps) < 0.8, `he is in its way, ${Math.min(...gaps).toFixed(1)} m from it`);
});

test('the stick says past which side of him', () => {
  for (const across of [-1, 1]) {
    const game = runningAt({ metres: 3 });
    game.touch('stick', 'pointermove', { pointer: 2, x: 50 + 35 * game.direction, y: 50 + 35 * across });
    game.swipe('stepover');
    game.step();
    const { heading, side } = moveOf(game);
    assert.equal(Math.sign(Math.sin(heading + side * 0.5)), across);
  }
});

test('a better dribbler may begin sooner; who has had the move done to him before waits for it', () => {
  const fallsFor = ({ skill, before = 0 }) => {
    const game = runningAt({ metres: 3.75, skill });
    for (let index = 0; index < before; index++) game.simulation.events.push({ type: 'skill', kind: 'stepover', fromId: game.carrier.id, toId: game.rival.id, observed: false, time: 0 });
    game.swipe('stepover');
    return play(game, 5).some(({ fooled }) => fooled);
  };
  assert.deepEqual([fallsFor({ skill: 90 }), fallsFor({ skill: 40 }), fallsFor({ skill: 90, before: 2 })], [true, false, false]);
});

test('whoever stands on the wrong foot is slow and cannot reach for the ball, and an agile man is over it sooner', () => {
  const secondsOf = attribute => {
    const game = runningAt({ metres: metresInTime('stepover') });
    Object.assign(game.rival.attributes, { acceleration: attribute, fitness: attribute });
    game.swipe('stepover');
    return play(game, 20).filter(({ fooled }) => fooled).length / 10;
  };
  const [agile, clumsy] = [90, 40].map(secondsOf);
  assert.ok(agile >= 0.4 && agile < clumsy && clumsy <= 1, `${agile} s and ${clumsy} s`);
});

test("the computer's man begins a move only while its moment can still come", () => {
  const metresOfMoment = ({ nearest, farthest }) => (nearest + farthest) / 2;
  const { api, simulation, carrier, rival, direction } = runningAt({ metres: metresOfMoment(ground.stepover.fools), speed: 0, comes: 0, skill: 95 }), ahead = metres => { rival.position.x = simulation.ball.position.x + direction * metres; };
  Object.assign(carrier, { position: { x: minimumAttackX * direction + carrier.position.x, y: 0 } });
  api.placeSimulationBall(simulation, { teamId: carrier.teamId, ownerId: carrier.id, position: { x: carrier.position.x + direction * 0.35, y: 0 } });
  rival.position.y = 0;
  api.forceSimulationDribble(simulation, carrier.id);
  simulation.ownerDecision.dribble = { target: { x: carrier.position.x + direction * 10, y: 0 }, score: 100 };
  ahead(metresOfMoment(ground.stepover.fools));
  assert.equal(api.chooseSimulationGroundSkill(simulation, carrier)?.kind, 'stepover');
  ahead(ground.stepover.fools.nearest - 0.1);
  assert.equal(api.chooseSimulationGroundSkill(simulation, carrier), null, 'the man is on top of the ball already');
  ahead(metresOfMoment(ground.stepover.fools));
  rival.velocity.x = -direction * 5;
  assert.equal(api.chooseSimulationGroundSkill(simulation, carrier), null, 'he will be by then');
});

test('nobody to do it to: the swipe costs him nothing', () => {
  const game = runningAt({ metres: 25 });
  game.swipe('stepover');
  play(game, 6);
  assert.equal(moveOf(game) ?? null, null);
  assert.ok(hasIt(game));
});

test('a match saved in the middle of a move goes on as it would have', () => {
  const game = runningAt({ metres: metresInTime('stepover') }), { api } = game;
  game.swipe('stepover');
  play(game, 3);
  const saved = api.restoreSimulation(JSON.parse(JSON.stringify(api.snapshotSimulation(game.simulation))));
  assert.equal(saved.ball.carry.skill.onTheRun, true);
  for (const simulation of [saved, game.simulation]) for (let index = 0; index < 10; index++) api.stepSimulation(simulation, undefined, { derby: true });
  assert.deepEqual(saved.ball.position, game.simulation.ball.position);
});

// The report's own measure, on matches the numbers were not tuned with. Every second moment of twelve matches says more than all of six: moments of one match are alike.
test('in matches a move in time gets him past the man, one at the wrong moment loses the ball', () => {
  const { api } = loadGame({ quiet: true }), share = (moves, is) => moves.filter(is).length / moves.length;
  const moves = UNSEEN_FIXTURES.flatMap(fixture => momentsOf({ fixture, view: VIEW }).holding.filter((_, index) => index % 2 === 0).flatMap(moment => moveFrom({ api }, moment)));
  for (const kind of Object.keys(running.moves)) {
    const done = moves.filter(move => move.kind === kind), [good, bad] = [done.filter(({ timing }) => timing === 'in time'), done.filter(({ timing }) => timing !== 'in time')];
    assert.ok(good.length >= 20 && bad.length >= 20, `${kind}: ${good.length} in time, ${bad.length} not`);
    assert.ok(share(good, ({ became }) => became === 'past') >= 0.65, `${kind} in time: past him in ${Math.round(100 * share(good, ({ became }) => became === 'past'))} %`);
    assert.ok(share(bad, ({ became }) => became === 'past') <= 0.45 && share(bad, ({ became }) => became === 'past') < share(good, ({ became }) => became === 'past') - 0.2, `${kind} at the wrong moment: past him in ${Math.round(100 * share(bad, ({ became }) => became === 'past'))} %`);
    assert.ok(share(bad, ({ became }) => became === 'lost') >= 0.45, `${kind} at the wrong moment: lost in ${Math.round(100 * share(bad, ({ became }) => became === 'lost'))} %`);
  }
});
