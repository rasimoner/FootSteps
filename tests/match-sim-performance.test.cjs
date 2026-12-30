const test = require('node:test');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createHash } = require('node:crypto');
const { labFixture, loadNativeLab } = require('./support/lab.cjs');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');

/* A complete match may take 2 s. The runners of GitHub are up to 2.6 times as slow as one another, though, so on a slow one the limit grows with the time the match without the
   ball has taken in the same run, up to 3.5 s. How many times as long as that each of the three matches takes is the median of the last 15 runs on GitHub (25 to 30 December
   2026); none of them was more than a tenth above it. The first one takes half as long again as the next, because it is compiled while it is played. */
const USUAL_LIMIT = 2000, LONGEST_LIMIT = 3500, ALLOWANCE = 1.15;
const TIMES_OFF_BALL = { shooting: [1.95, 1.34, 1.23], career: [1.41, 1.39, 1.27] };
let offBallMilliseconds = 0;

const limitsOf = matches => TIMES_OFF_BALL[matches].map(times => Math.min(LONGEST_LIMIT, Math.max(USUAL_LIMIT, offBallMilliseconds * times * ALLOWANCE)));
const inMilliseconds = times => `${times.map(time => time.toFixed(1)).join(', ')} ms`;

let measuredLab;
function loadMeasuredLab() {
  // The application and report reuse one loaded module; separate tree-shaken imports would benchmark cold JIT variants.
  measuredLab ??= loadNativeLab(['createSimulation', 'createLabScenario', 'createLabBallDriver', 'advanceLabBall', 'stepSimulation', 'readSimulationStatistics', 'resumeSimulation']);
  return measuredLab;
}


test('off-ball optimisation preserves every baseline position over 90 minutes', t => {
  const { api, simulation } = labFixture({ seed: 901 });
  const driver = api.createLabBallDriver(901);
  const positions = Buffer.alloc(54000 * 22 * 2 * 8);
  let offset = 0;
  const started = performance.now();
  for (let tick = 0; tick < 54000; tick++) {
    api.stepSimulation(simulation, api.advanceLabBall(driver, simulation));
    for (const team of simulation.teams) for (const player of team.players) {
      positions.writeDoubleLE(player.position.x, offset); offset += 8;
      positions.writeDoubleLE(player.position.y, offset); offset += 8;
    }
  }
  const elapsed = performance.now() - started;
  offBallMilliseconds = elapsed;
  t.diagnostic(`Node ${process.version}: off-ball 90 minutes ${elapsed.toFixed(1)} ms (including trajectory hashing)`);
  assert.equal(createHash('sha256').update(positions).digest('hex'), '9b1126b840f9ad5ec641b19abbdc01fd4f66afd11acba238e6207aee31d16754');
});

test('the native headless off-ball engine stays within its 3 s CI budget', async t => {
  const api = await loadMeasuredLab();
  const simulation = api.createSimulation(api.createLabScenario({ seed: 901 }));
  const driver = api.createLabBallDriver(901);
  const started = performance.now();
  for (let tick = 0; tick < 54000; tick++) api.stepSimulation(simulation, api.advanceLabBall(driver, simulation));
  const elapsed = performance.now() - started;
  t.diagnostic(`Node ${process.version}: native off-ball 90 minutes ${elapsed.toFixed(1)} ms`);
  assert.equal(simulation.time, 5400);
  assert.ok(elapsed < 3000, `native off-ball exceeded 3 s CI budget: ${elapsed.toFixed(1)} ms`);
});

test('each of three complete native shooting/keeper matches stays within the 2 s budget, longer only on a slow machine', async t => {
  const api = await loadMeasuredLab();
  const runs = Array.from({ length: 3 }, () => measureCompleteShootingMatch(api));
  const milliseconds = runs.map(run => run.milliseconds), limits = limitsOf('shooting');
  const median = [...milliseconds].sort((left, right) => left - right)[1];
  t.diagnostic(`Node ${process.version}: native shooting/keepers 90 minutes median ${median.toFixed(1)} ms; runs ${inMilliseconds(milliseconds)}; limits ${inMilliseconds(limits)}; ${JSON.stringify(runs[0].statistics)}`);
  assert.ok(milliseconds.every((value, match) => value < limits[match]), `native shooting and keepers exceeded the budget of ${inMilliseconds(limits)}: ${inMilliseconds(milliseconds)}`);
});

test('three complete matches with career fitness and injury processing each remain below 2 s, longer only on a slow machine', async t => {
  const api = await loadMeasuredLab();
  const times = [], limits = limitsOf('career');
  for (const seed of [901, 731, 16]) {
    const simulation = api.createSimulation({ ...api.createLabScenario({ seed }), workload: true });
    const started = performance.now();
    while (simulation.match.phase !== 'ended') {
      if (simulation.paused) api.resumeSimulation(simulation);
      api.stepSimulation(simulation);
    }
    times.push(performance.now() - started);
    assert.equal(simulation.tick - simulation.clock.stoppedTicks, 54000);
  }
  t.diagnostic(`Node ${process.version}: workload/injuries 90 minutes ${inMilliseconds(times)}; limits ${inMilliseconds(limits)}`);
  assert.ok(times.every((time, match) => time < limits[match]), `career processing exceeded the budget of ${inMilliseconds(limits)}: ${inMilliseconds(times)}`);
});

function measureCompleteShootingMatch(api) {
  const simulation = api.createSimulation(api.createLabScenario({ seed: 901 }));
  const started = performance.now();
  while (simulation.match.phase !== 'ended') api.stepSimulation(simulation);
  const milliseconds = performance.now() - started;
  const statistics = api.readSimulationStatistics(simulation);
  assert.equal(simulation.tick - simulation.clock.stoppedTicks, 54000);
  // Football ranges are reported across five seeds; this test guards completed physical work and wall time.
  assert.equal(simulation.match.phase, 'ended');
  assert.ok(statistics.shots > 0 && statistics.shotsOnTarget > 0 && statistics.saves > 0 && statistics.goals > 0);
  assert.ok(statistics.passes > 0 && statistics.interceptions > 0 && statistics.dribbles > 0 && statistics.tackles > 0);
  return { milliseconds, statistics };
}

test('all active and halftime steps, ball flights, events and scores repeat with the same seed and input', async () => {
  const api = await loadMeasuredLab();
  const first = completeShootingDigest(api), second = completeShootingDigest(api);
  assert.deepEqual(first, second);
});

function completeShootingDigest(api) {
  const simulation = api.createSimulation(api.createLabScenario({ seed: 901 }));
  const hash = createHash('sha256'), positions = Buffer.alloc((22 * 2 + 6) * 8);
  while (simulation.match.phase !== 'ended') {
    api.stepSimulation(simulation);
    let offset = 0;
    for (const team of simulation.teams) for (const player of team.players) {
      positions.writeDoubleLE(player.position.x, offset); offset += 8;
      positions.writeDoubleLE(player.position.y, offset); offset += 8;
    }
    for (const value of [simulation.ball.position.x, simulation.ball.position.y, simulation.ball.height,
      simulation.ball.velocity.x, simulation.ball.velocity.y, simulation.ball.verticalVelocity]) {
      positions.writeDoubleLE(value, offset); offset += 8;
    }
    hash.update(positions);
  }
  assertFullMatchContactLog(simulation.events);
  assertFullMatchScoringLog(simulation);
  return { score: simulation.match.score, ball: simulation.ball, positions: hash.digest('hex'), events: createHash('sha256').update(JSON.stringify(simulation.events)).digest('hex') };
}

function assertFullMatchContactLog(events) {
  for (let index = 0; index < events.length; index++) {
    const foul = events[index];
    if (foul.type !== 'foul') continue;
    const contact = events[index - 1];
    assert.ok(['tackle', 'duel'].includes(contact?.type));
    assert.equal(contact.fromId, foul.fromId);
    assert.equal(contact.toId, foul.toId);
    assert.equal(contact.time, foul.time);
  }
}

function assertFullMatchScoringLog(simulation) {
  const goals = simulation.events.filter(event => event.type === 'goal');
  assert.equal(goals.length, Object.values(simulation.match.score).reduce((sum, value) => sum + value, 0));
  let previousTime = 0;
  simulation.events.forEach((event, index) => {
    assert.ok(event.time + 1e-8 >= previousTime, `${event.type}: chronological event log`);
    previousTime = event.time;
    if (event.type !== 'goal') return;
    assert.ok(event.shotId < index);
    const shot = simulation.events[event.shotId];
    assert.equal(shot.type, 'shot');
    assert.equal(shot.fromId, event.fromId);
    assert.ok(shot.time <= event.time);
  });
  assert.equal(simulation.events.filter(event => event.type === 'half').length, 1);
  assert.equal(simulation.events.filter(event => event.type === 'end').length, 1);
}

/* As long as the button is down every step of the engine asks anew whom the pass would go to, for the mark at his feet. Among 180 places of ten
   men that took 54 ms with the through ball; a phone is several times slower and has 100 ms for a step. */
const HELD_STEP_BUDGET_MS = 10;

function stepsWithHeld(button) {
  const career = careerGame('touch'), times = [];
  for (let x = -30; x <= 20; x += 5) {
    const opponents = career.simulation.teams[1].players, places = opponents.map(({ position }) => position);
    giveBall(career, { x });
    for (const [index, opponent] of opponents.entries()) opponent.position = places[index];
    career.press(button);
    for (let step = 0; step < 4; step++) {
      const started = performance.now();
      career.step();
      times.push(performance.now() - started);
    }
    career.release(button);
    career.step(10);
  }
  return times.sort((left, right) => left - right);
}

for (const button of ['pass', 'through']) test(`a step with the ${button} button held stays within its budget`, t => {
  const times = stepsWithHeld(button), median = times[Math.floor(times.length / 2)];
  t.diagnostic(`Node ${process.version}: ${button} held, median ${median.toFixed(2)} ms a step, longest ${times.at(-1).toFixed(2)} ms`);
  assert.ok(median < HELD_STEP_BUDGET_MS, `${median.toFixed(2)} ms`);
});
