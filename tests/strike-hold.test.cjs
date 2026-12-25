const test = require('node:test');
const assert = require('node:assert/strict');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');
const strikes = require('../src/data/match-sim-strikes.json');
const { derby } = require('../src/data/santra.json');

const PRESS_SECONDS = [0, 0.4, 0.8, 1.5, 3], AFTER_SECONDS = 2, STEP = 0.1, RUN_SPEED = 6;
const TYPES = { shoot: 'shot', pass: 'pass', through: 'pass', cross: 'pass' };
const FULL_SECONDS = (1 - derby.minimumCharge) * derby.chargeMs / 1000, LATEST_SECONDS = 1;
const steps = seconds => Math.round(seconds / STEP);
const homeStrikes = ({ simulation }, since = 0) => [...simulation.events].slice(since).filter(event => event.strike && simulation.teams[0].players.some(player => player.id === event.fromId));

/* One press of `seconds`, then two more seconds with the hands off: what the ball did, and when. */
function pressFor(device, { button, seconds, running }) {
  const game = careerGame(device), carrier = giveBall(game, running ? { speed: RUN_SPEED, x: 10 } : {}), { direction } = game.simulation.teams[0];
  if (running) { game.steer(direction); game.step(3); }
  const since = game.simulation.events.length, pressedAt = game.simulation.time;
  game.press(button);
  game.step(steps(seconds));
  game.release(button);
  game.step(steps(AFTER_SECONDS));
  return { game, carrier, struck: homeStrikes(game, since), pressedAt };
}

for (const device of ['touch', 'keyboard']) for (const button of Object.keys(TYPES)) for (const running of [false, true]) {
  test(`${device}, ${running ? 'running' : 'standing'}: every press of ${button}, short or long, is one strike`, () => {
    const waits = PRESS_SECONDS.map(seconds => {
      const { carrier, struck, pressedAt } = pressFor(device, { button, seconds, running });
      assert.deepEqual(struck.map(event => [event.type, event.fromId]), [[TYPES[button], carrier.id]], `pressed for ${seconds} s`);
      return struck[0].time - pressedAt;
    });
    const [full, longer, longest] = waits.slice(-3);
    assert.ok(waits[1] < full && full <= LATEST_SECONDS, `struck after ${waits}`);
    assert.ok(Math.abs(longer - full) < 1e-6 && Math.abs(longest - full) < 1e-6, `pressing on does not delay the ball: ${waits}`);
  });
}

for (const device of ['touch', 'keyboard']) {
  test(`${device}: with the power full the strike goes by itself, the bar closes and the button comes up`, () => {
    const game = careerGame(device);
    giveBall(game);
    game.press('shoot');
    game.step(3);
    game.draw();
    assert.equal(game.element('shoot').classList.contains('down'), true);
    assert.equal(game.element('meter').hidden, false);
    game.step(steps(FULL_SECONDS) - 2);
    assert.notEqual(game.simulation.ball.strike?.committedAt ?? homeStrikes(game)[0], undefined, 'the strike is on its way');
    game.draw();
    assert.equal(game.element('shoot').classList.contains('down'), false);
    assert.equal(game.element('meter').hidden, true);
  });

  test(`${device}: the bar changes colour shortly before the strike goes by itself`, () => {
    const game = careerGame(device), almostFull = () => { game.draw(); return game.element('meter').dataset.almostFull; };
    giveBall(game);
    game.press('shoot');
    game.step(2);
    assert.equal(almostFull(), 'false');
    game.step(steps(FULL_SECONDS) - 3);
    assert.equal(almostFull(), 'true');
    game.release('shoot');
    game.step(12);
    giveBall(game);
    game.press('pass');
    assert.equal(almostFull(), 'false', 'the next press starts from the beginning');
  });

  test(`${device}: a finger left on the button after the strike starts nothing until it presses again`, () => {
    const game = careerGame(device);
    giveBall(game);
    game.press('pass');
    game.step(12);
    assert.equal(homeStrikes(game).length, 1);
    giveBall(game);
    const since = game.inputs.length;
    game.step(10);
    game.release('pass');
    game.step(2);
    assert.ok(game.inputs.slice(since).every(input => !input.action && !input.preparing), 'the old press asks for nothing');
    assert.equal(homeStrikes(game).length, 1);
    game.press('pass');
    game.step(12);
    assert.equal(homeStrikes(game).length, 2, 'a new press strikes again');
  });

  for (const button of ['pass', 'shoot', 'through']) test(`${device}: lifting the finger from ${button} after the ball is lost neither tackles nor changes the player`, () => {
    const game = careerGame(device);
    giveBall(game);
    game.press(button);
    game.step(10);
    game.session.defending = true;
    const since = game.inputs.length;
    game.read();
    game.release(button);
    game.read();
    assert.ok(game.inputs.slice(since).every(input => !input.action), JSON.stringify(game.inputs.slice(since)));
  });

  test(`${device}: a button held since before the ball arrives strikes at the first chance`, () => {
    const game = careerGame(device), { simulation } = game, [home] = simulation.teams;
    giveBall(game);
    simulation.ball.ownerId = null;
    game.press('shoot');
    for (let count = 0; count < 10; count++) { simulation.ball.position = { x: 0, y: 30 }; simulation.ball.velocity = { x: 0, y: 0 }; game.step(); }
    assert.equal(homeStrikes(game).length, 0);
    giveBall(game);
    const arrivedAt = simulation.time;
    game.step(4);
    const [shot] = homeStrikes(game);
    assert.equal(shot?.type, 'shot');
    assert.ok(shot.time - arrivedAt <= strikes.shot.windupSeconds + STEP + 1e-9, `struck ${shot.time - arrivedAt} s after the ball came, ${home.id}`);
  });
}

for (const device of ['touch', 'keyboard']) test(`${device}: a ball knocked away under the button ends the press, whoever gets it next`, () => {
  const game = careerGame(device), { simulation } = game;
  giveBall(game);
  game.press('shoot');
  game.step(3);
  simulation.ball.ownerId = null;
  game.draw();
  assert.equal(game.element('shoot').classList.contains('down'), false);
  assert.equal(game.element('meter').hidden, true);
  giveBall(game);
  const since = game.inputs.length;
  game.step(8);
  game.release('shoot');
  game.step(3);
  assert.ok(game.inputs.slice(since).every(input => !input.action && !input.preparing));
  assert.equal(homeStrikes(game).length, 0);
});
