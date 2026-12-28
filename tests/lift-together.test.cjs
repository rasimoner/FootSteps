const test = require('node:test');
const assert = require('node:assert/strict');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');

/* Both thumbs often come up together, the one on the stick a moment before the other. The pass still goes to the man it has shown: the man
   who had the mark under his feet. */
const MOMENT = 1, LATER = 3;

/* One man stands free up the pitch, where the best pass goes; the other one behind the passer, where the thumb points. Everybody else is far
   away and stands on no line with them. */
function betweenTwo() {
  const career = careerGame('touch'), { simulation } = career, [home, away] = simulation.teams, { direction } = home, passer = giveBall(career, { x: -20 });
  const mates = home.players.filter(player => player !== passer), [ahead, behind] = mates.slice(-2);
  for (const [index, player] of mates.entries()) place(player, { x: -50, y: -30 + index * 2 }, direction);
  for (const [index, player] of away.players.entries()) place(player, { x: 48, y: -28 + index * 5 }, direction);
  place(ahead, { x: -8, y: 3 }, direction);
  place(behind, { x: -32, y: 2 }, direction);
  return { ...career, ahead, behind, back: -direction };
}

const place = (player, { x, y }, direction) => Object.assign(player, { position: { x: x * direction, y }, target: { x: x * direction, y }, velocity: { x: 0, y: 0 } });

const receiverOf = ({ simulation, step }) => {
  step(8);
  return simulation.events.find(({ type }) => type === 'pass')?.toId;
};

test('with the stick at rest the pass goes up the pitch', () => {
  const scene = betweenTwo();
  scene.press('pass'); scene.step(); scene.release('pass');
  assert.equal(receiverOf(scene), scene.ahead.id);
});

test('a thumb that comes up a moment before the button still shows the man', () => {
  const scene = betweenTwo();
  scene.steer(scene.back); scene.press('pass'); scene.step(MOMENT);
  scene.letGoStick(); scene.step(MOMENT);
  assert.equal(scene.session.meantPass.receiverId, scene.behind.id, 'the mark stays with him');
  scene.release('pass');
  assert.equal(receiverOf(scene), scene.behind.id);
});

test('one that has left the stick a while ago shows nobody any more', () => {
  const scene = betweenTwo();
  scene.steer(scene.back); scene.press('pass'); scene.step(MOMENT);
  scene.letGoStick(); scene.step(LATER);
  scene.release('pass');
  assert.equal(receiverOf(scene), scene.ahead.id);
});
