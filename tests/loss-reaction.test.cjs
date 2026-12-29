const test = require('node:test');
const assert = require('node:assert/strict');
const { defendingSide } = require('./support/defending-side.cjs');

const BOTH = [0, 1], name = side => side ? 'the opponent' : 'the user\'s team';

// The ball has just been lost far up the pitch, with the midfield ahead of it.
function justLost({ side, tactics }) {
  const scene = defendingSide({ side, ball: [75, 0], tactics }), { team, at, by } = scene;
  team.phase = 'counterpress';
  for (const [slot, y] of [['LCM', -8], ['RCM', 8]]) scene.place(by(slot), at(80, y));
  scene.decide();
  return scene;
}

for (const side of BOTH) test(`a team that presses high hunts for the ball it has just lost, wherever that is (${name(side)})`, () => {
  assert.equal(justLost({ side, tactics: { press: 'Yüksek' } }).roles('press').length, 1);
});

for (const side of BOTH) for (const tactics of [{ press: 'Düşük' }, { approach: 'Kontra' }]) test(`a team that waits or counters sprints back behind it (${name(side)}, ${Object.values(tactics)})`, () => {
  const { by } = justLost({ side, tactics });
  for (const slot of ['LCM', 'RCM']) assert.equal(by(slot).gait, 'sprint', slot);
});
