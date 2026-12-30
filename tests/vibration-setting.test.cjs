const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./support/game.cjs');

/* "Titreşim": whether the phone may tremble when the ring lights up. It is on until somebody turns it off, and belongs to the phone, not to the career. */
function openedGame() {
  const game = loadGame({ quiet: true });
  game.run('S=fresh();init();recallDeviceSettings()');
  return game;
}

test('it is on until it is turned off, and the phone remembers that for every career', () => {
  const game = openedGame();
  assert.equal(game.run('vibration'), true);
  game.run('save()');
  const before = game.run("localStorage.getItem('msv4')");
  game.run('rememberVibration(false);save()');
  assert.equal(game.run("localStorage.getItem('msv4')"), before, 'it is no part of a save');
  game.run('vibration=true;recallDeviceSettings()');
  assert.equal(game.run('vibration'), false);
  game.run('rememberVibration(true);vibration=false;recallDeviceSettings()');
  assert.equal(game.run('vibration'), true);
});

test('it goes its own way beside the battery saver', () => {
  const game = openedGame();
  game.run('rememberBatterySaver(true);rememberVibration(false);rememberBatterySaver(false);vibration=true;recallDeviceSettings()');
  assert.deepEqual([game.run('batterySaver'), game.run('vibration')], [false, false]);
});

test('the settings have a switch for it', () => {
  const game = openedGame(), pressed = on => new RegExp(`data-action="toggleVibration"[^>]*aria-pressed="${on}"[^>]*>Titreşim: ${on ? 'açık' : 'kapalı'}`);
  assert.match(game.run('experimentalMatchSetting()'), pressed(true));
  game.run('toggleVibration()');
  assert.match(game.run('experimentalMatchSetting()'), pressed(false));
});
