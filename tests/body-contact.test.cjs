const test = require('node:test');
const assert = require('node:assert/strict');
const { createBodyDuel, between, stand, running, runInto, STEP_SECONDS } = require('./support/body-duel.cjs');
const { strikeFixture, manualControl } = require('./support/strike.cjs');

const HEAD_ON = [{ from: { x: 0, y: 0 }, to: { x: 20, y: 0 }, speed: 6 }, { from: { x: 6, y: 0.1 }, to: { x: -20, y: 0.1 }, speed: 6 }];
const speedOf = ({ velocity }) => Math.hypot(velocity.x, velocity.y);

test('two men who run straight at each other never share a place, jump or stick together', () => {
  const { api, simulation, home: [runner], away: [rival] } = createBodyDuel();
  running(runner, HEAD_ON[0]);
  running(rival, HEAD_ON[1]);
  const { nearest, longestStep } = runInto(api, simulation, { men: [runner, rival], seconds: 3 });
  assert.ok(nearest >= 0.4, `they came as near as ${nearest.toFixed(2)} m`);
  assert.ok(longestStep <= runner.limits.maxSpeed * 1.05 * STEP_SECONDS, `one of them moved ${longestStep.toFixed(2)} m in one step`);
  assert.ok(runner.position.x > 8 && rival.position.x < -2, 'both got past each other and ran on');
});

test('the lighter and weaker one gives way, the stronger one keeps his line', () => {
  const { api, simulation, home: [strong], away: [weak] } = createBodyDuel();
  running(strong, { ...HEAD_ON[0], strength: 95, weight: 92 });
  running(weak, { ...HEAD_ON[1], strength: 25, weight: 63 });
  runInto(api, simulation, { men: [strong, weak], seconds: 1 });
  assert.equal(strong.push.byId, weak.id);
  const [little, much] = [strong, weak].map(({ push }) => Math.hypot(push.x, push.y));
  assert.ok(much > 2 * little, `the strong one lost ${little.toFixed(2)} m/s and the weak one ${much.toFixed(2)} m/s`);
});

test('a hard push makes him stagger, a brush in passing does not', () => {
  const { api, simulation, home: [hit, brushed], away: [rival, passing] } = createBodyDuel();
  running(hit, { ...HEAD_ON[0], weight: 65 });
  running(rival, { ...HEAD_ON[1], weight: 92 });
  running(brushed, { from: { x: 0, y: 15 }, to: { x: 20, y: 15 }, speed: 5 });
  running(passing, { from: { x: 0, y: 15.5 }, to: { x: 20, y: 15.2 }, speed: 5 });
  runInto(api, simulation, { men: [hit, rival], seconds: 0.8 });
  assert.equal(hit.push.staggers, true);
  assert.notEqual(brushed.push?.staggers, true);
});

test('who shields the ball is harder to move than who does not', () => {
  const moved = motionMode => {
    const { api, simulation, home: [carrier], away: [rival] } = createBodyDuel();
    stand(carrier, { x: 0, y: 0 });
    Object.assign(carrier, { motionMode, heading: Math.PI });
    running(rival, { from: { x: 3, y: 0.05 }, to: { x: -10, y: 0.05 }, speed: 6 });
    runInto(api, simulation, { men: [carrier, rival], seconds: 0.6 });
    return Math.hypot(carrier.push.x, carrier.push.y);
  };
  assert.ok(moved('shield') < moved(null));
});

test('men who were put down in the same place come apart softly', () => {
  const { api, simulation, home: [one], away: [other] } = createBodyDuel();
  stand(one, { x: 0, y: 0 });
  stand(other, { x: 0.05, y: 0 });
  for (const player of [one, other]) player.target = { ...player.position };
  const { longestStep } = runInto(api, simulation, { men: [one, other], seconds: 1.5 });
  assert.ok(between(one, other) > 0.4);
  assert.ok(longestStep <= 0.16, `one of them moved ${longestStep.toFixed(2)} m in one step`);
});

test('whoever lies on the grass or slides is not pushed about by bodies', () => {
  const { api, simulation, home: [lying, sliding], away: [rival] } = createBodyDuel();
  stand(lying, { x: 0, y: 0 });
  lying.duel.state = 'grounded';
  assert.equal(api.hasSolidBody(lying), false);
  sliding.duel.tackle = { kind: 'sliding' };
  assert.equal(api.hasSolidBody(sliding), false);
  running(rival, { from: { x: 2, y: 0 }, to: { x: -10, y: 0 }, speed: 5 });
  runInto(api, simulation, { men: [lying, rival], seconds: 1 });
  assert.deepEqual({ ...lying.position }, { x: 0, y: 0 });
});

test('a crowd in the box finds room for everybody', () => {
  const { api, simulation, home, away } = createBodyDuel(), crowd = [...home, ...away];
  crowd.forEach((player, index) => running(player, { from: { x: 40 + 2.5 * Math.cos(index), y: 2.5 * Math.sin(index) }, to: { x: 40, y: 0 }, speed: 4 }));
  for (let round = 0; round < 25; round++) {
    runInto(api, simulation, { men: crowd, seconds: STEP_SECONDS });
    const nearest = Math.min(...crowd.flatMap((one, index) => crowd.slice(index + 1).map(other => between(one, other))));
    assert.ok(nearest >= 0.3, `two of them came as near as ${nearest.toFixed(2)} m`);
  }
  assert.ok(crowd.every(player => speedOf(player) < 1.5), 'they come to rest and do not tremble');
});

test('a match without the career rules is left as it was', () => {
  const { api, simulation, home: [one], away: [other] } = createBodyDuel();
  simulation.workload.enabled = false;
  running(one, HEAD_ON[0]);
  running(other, HEAD_ON[1]);
  runInto(api, simulation, { men: [one, other], seconds: 1 });
  assert.equal(one.push, undefined);
  assert.equal(one.position.y, 0);
});

test('the player who stops with the ball and an opponent on his back braces himself like any other man who shields it', () => {
  const fixture = strikeFixture(), { api, simulation, carrier } = fixture, rival = simulation.teams[1].players.at(-1);
  const steersWith = (stick, rivalBehind) => {
    rival.position = { x: carrier.position.x - rivalBehind, y: carrier.position.y };
    api.stepSimulation(simulation, undefined, manualControl(fixture, { stick }));
    return carrier.motionMode;
  };
  const atRest = { x: 0, y: 0, strength: 0 };
  assert.equal(steersWith(atRest, 0.9), 'shield');
  assert.equal(steersWith(atRest, 6), 'dribble', 'nobody is near him');
  assert.equal(steersWith({ x: 1, y: 0, strength: 1 }, 0.9), 'dribble', 'the stick has him run at once');
});
