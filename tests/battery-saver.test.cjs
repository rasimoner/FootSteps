const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');
const { loadScene } = require('./support/simulation-scene.cjs');

/* "Pil dostu" draws a match 30 times a second instead of 60. The game goes on at its own speed and takes what the player
   presses as soon as ever; only the pictures in between are left out. */
function startCareerMatch({ hertz, saver }) {
  const game = loadGame({ quiet: true });
  game.ctx.requestAnimationFrame = () => 1;
  game.ctx.performance = { now: () => 0 };
  game.run(`S=fresh();init();batterySaver=${saver};startMatch();resumeLive()`);
  game.ctx.pictures = 0;
  game.run('presentation.simulation3d={paint(){pictures++},detach(){},mount(){}}');
  const steps = [];
  return { game, steps, play(seconds) {
    for (let picture = 0; picture <= seconds * hertz; picture++) {
      const before = game.run('M.simulation.tick');
      game.run(`liveFrameStep(${picture * 1000 / hertz})`);
      if (game.run('M.simulation.tick') > before) steps.push(picture);
    }
    return { pictures: game.ctx.pictures, tick: game.run('M.simulation.tick'), steps };
  } };
}

test('a match is drawn 60 times a second, and no more on a screen that could', () => {
  for (const [hertz, pictures] of [[60, 60], [120, 60], [90, 90], [30, 30]]) {
    const drawn = startCareerMatch({ hertz, saver: false }).play(3).pictures / 3;
    assert.ok(Math.abs(drawn - pictures) <= 2, `${hertz} Hz: ${drawn.toFixed(1)} pictures a second`);
  }
});

test('the battery saver draws it 30 times a second', () => {
  for (const hertz of [60, 90, 120, 30]) {
    const drawn = startCareerMatch({ hertz, saver: true }).play(3).pictures / 3;
    assert.ok(drawn <= 34 && drawn >= 28, `${hertz} Hz: ${drawn.toFixed(1)} pictures a second`);
  }
});

test('the game steps at the very same moments with it, so that a key does what it does as early', () => {
  const usual = startCareerMatch({ hertz: 60, saver: false }).play(4), saving = startCareerMatch({ hertz: 60, saver: true }).play(4);
  assert.ok(usual.tick > 30);
  assert.equal(saving.tick, usual.tick);
  assert.deepEqual(saving.steps, usual.steps);
});

test('the phone remembers it for every career, and it is no part of a save', () => {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();save()');
  const before = game.run("localStorage.getItem('msv4')");
  game.run('rememberBatterySaver(true);save()');
  assert.equal(game.run("localStorage.getItem('msv4')"), before, 'the save is the same');
  game.run('batterySaver=false;recallDeviceSettings()');
  assert.equal(game.run('batterySaver'), true);
  game.run('rememberBatterySaver(false);batterySaver=true;recallDeviceSettings()');
  assert.equal(game.run('batterySaver'), false);
});

test('the settings have a switch for it', () => {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init()');
  assert.match(game.run('experimentalMatchSetting()'), /data-action="toggleBatterySaver"[^>]*aria-pressed="false"[^>]*>Pil dostu/);
  game.run('toggleBatterySaver()');
  assert.equal(game.run('batterySaver'), true);
  assert.match(game.run('experimentalMatchSetting()'), /data-action="toggleBatterySaver"[^>]*aria-pressed="true"[^>]*>Pil dostu/);
});

test('30 pictures a second that were asked for cost no sharpness, not even for a moment', async () => {
  const { createResolutionGuard, setBatterySaver } = await loadScene(), ratios = [];
  setBatterySaver(true);
  const guard = createResolutionGuard({ getPixelRatio: () => ratios.at(-1) ?? 2, setPixelRatio: ratio => ratios.push(ratio) });
  for (let picture = 0; picture < 2000; picture++) guard(picture * 1000 / 30);
  setBatterySaver(false);
  assert.deepEqual(ratios, []);
});
