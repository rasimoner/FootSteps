const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');
const { playbackRates } = require('../src/data/match-duration.json');

/* The speed buttons are called 0,5×, 1× and 2×, and the match goes 1, 1.25 and 1.75 times as fast as the clock on the wall with them:
   slower was too slow to watch, and faster too fast to play. Only the watching changes, not the match. */
const BUTTONS = [0.5, 1, 2], GAME_SECONDS_PER_MINUTE = { 0.5: 60, 1: 75, 2: 105 }, PICTURES_PER_SECOND = 60;

function startMatch({ button, minutes = 7, saver = false, document }) {
  const game = loadGame({ quiet: true, document });
  game.ctx.requestAnimationFrame = () => 1;
  game.ctx.performance = { now: () => 0 };
  game.run(`S=fresh();init();S.matchSalt=73;S.matchDurationMinutes=${minutes};batterySaver=${saver};startMatch();setMatchSpeed(${button});resumeLive()`);
  return game;
}

// Plays so many seconds on the wall, and says for each picture that was drawn when that was and how far the match was in it.
function watch(game, seconds) {
  const shown = [];
  game.ctx.isDrawn = false;
  game.run('presentation.simulation3d={paint(){isDrawn=true},detach(){},mount(){}}');
  for (let picture = 0; picture <= seconds * PICTURES_PER_SECOND; picture++) {
    game.run(`isDrawn=false;liveFrameStep(${picture * 1000 / PICTURES_PER_SECOND})`);
    if (game.ctx.isDrawn) shown.push({ at: picture / PICTURES_PER_SECOND, time: game.run('M.simulation.time + M.simulationPlayback.accumulatorSeconds') });
  }
  return shown;
}

for (const saver of [false, true]) for (const button of BUTTONS) test(`${button}× plays ${GAME_SECONDS_PER_MINUTE[button]} seconds of the match in a minute, in even pictures${saver ? ', with the battery saver too' : ''}`, () => {
  const game = startMatch({ button, saver }), shown = watch(game, 60), expected = GAME_SECONDS_PER_MINUTE[button];
  assert.ok(Math.abs(game.run('M.simulation.time') - expected) <= expected / 100, `${game.run('M.simulation.time')} s instead of ${expected}`);
  assert.ok(shown.length >= 60 * (saver ? 30 : PICTURES_PER_SECOND), `${shown.length} pictures`);
  const paces = shown.slice(1).map(({ at, time }, index) => (time - shown[index].time) / (at - shown[index].at)), uneven = paces.filter(pace => Math.abs(pace - expected / 60) > 1e-6);
  assert.equal(uneven.length, 0, `${uneven.length} of ${paces.length} pictures go on faster or slower than the others, such as ${uneven[0]}`);
});

test('the same match is played whatever the speed it is watched at', () => {
  const [slowest, ...others] = BUTTONS.map(button => {
    const game = startMatch({ button, minutes: 3 });
    for (let count = 0; count < 9000 && !game.run('M.finished'); count++) game.run(`if(M.reason==='half')startSecondHalf();if(M.requiredSubstitution){const bench=eligibleSubstitutes()[0];if(bench)queueExperimentalSubstitution({outId:M.requiredSubstitution.playerId,inId:bench.id})}if(M.pause)resumeLive();advanceExperimentalPlayback(1/20,{maxSteps:512})`);
    assert.ok(game.run('M.finished'));
    return game.json('{events:M.simulation.events,score:M.simulation.match.score,rngState:M.simulation.rngState,tick:M.simulation.tick}');
  });
  for (const other of others) assert.deepEqual(other, slowest);
});

test('a match keeps the button and not the speed behind it', () => {
  for (const button of BUTTONS) {
    const game = startMatch({ button });
    watch(game, 1);
    game.run('pauseLive();save()');
    const reopened = loadGame({ storage: new Map(game.storage), quiet: true });
    assert.equal(reopened.run('M.speed'), button);
  }
});

test('a button is held as long for the same shot at every speed', () => {
  const powers = BUTTONS.map(button => {
    const game = careerGame('touch', { stepMilliseconds: 100 / playbackRates[button] });
    giveBall(game);
    game.press('shoot');
    game.wait(400);
    game.release('shoot');
    game.step();
    return game.inputs.at(-1).power;
  });
  assert.ok(powers[0] > 0.5 && powers[0] < 1, `${powers[0]}`);
  for (const power of powers) assert.equal(power, powers[0]);
});

test('nothing on the screen says how fast the match really goes', () => {
  const label = {}, root = { dataset: {}, clientWidth: 100, clientHeight: 100, querySelectorAll: () => [], querySelector: () => node(), style: { getPropertyValue: () => '', setProperty() {} }, classList: { toggle() {} }, setAttribute() {} };
  const node = () => ({ style: {}, dataset: {}, classList: { toggle() {} } }), nodes = { '[data-sim-mode]': label, '[data-sim-pitch]': root };
  const expected = { 0.5: 'Doğal akış · 7 dk · 0,5× · 2D', 1: 'Doğal akış · 5,6 dk · 1× · 2D', 2: 'Doğal akış · 4 dk · 2× · 2D' };
  for (const button of BUTTONS) {
    const game = startMatch({ button, document: query => nodes[query] });
    game.run("M.fieldView='2d';advanceExperimentalPlayback(1);paintExperimentalPitch()");
    assert.equal(label.textContent, expected[button]);
  }
});

test('the settings say how long a match of each length takes', () => {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init()');
  for (const [minutes, slowest, usual] of [[3, '3', '2,4'], [5, '5', '4'], [7, '7', '5,6'], [10, '10', '8']]) {
    game.run(`setMatchDurationMinutes(${minutes})`);
    assert.ok(game.run('experimentalMatchSetting()').includes(`0,5× hızda ${slowest}, 1× hızda yaklaşık ${usual} dakika`), `${minutes} minutes`);
  }
});
