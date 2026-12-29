const test = require('node:test');
const assert = require('node:assert/strict');
const { handInDefence, strew, rivalPasses } = require('./support/hand-in-defence.cjs');

/* Whose turn it is in the player's hand when the other side passes the ball on. Their man plays it square from the left to the right. One of the
   player's men is left behind by him and runs back, the thumb down towards his own goal; another one only has to step out into the way of it. */
function squarePass({ slot = 'LCM', thumb = [-1, 0], first = [42, -13], before = () => {} } = {}) {
  const scene = handInDefence({ ball: [40, -14], slot });
  strew(scene, ['LCM', 'RCM', 'LCB']);
  scene.place(scene.by('LCM'), scene.at(...first)); scene.place(scene.by('RCM'), scene.at(37, 4)); scene.place(scene.by('LCB'), scene.at(15, 3));
  const push = { x: thumb[0] * scene.team.direction, y: thumb[1] };
  before(scene, push);
  rivalPasses(scene, { to: 'RCM', spot: [41, 10] });
  return { ...scene, push };
}

test('when they pass, the man who can do most about it is in hand at once, though the thumb is down', () => {
  const { hold, push, inHand } = squarePass();
  hold(push, 2);
  assert.equal(inHand().slot, 'RCM');
});

test('the thumb that still pushes where the man before had to go does not send the new one the wrong way', () => {
  const { hold, push, inHand, team } = squarePass(), out = () => inHand().velocity.x * team.direction;
  let back = 0;
  hold(push, 4, () => { back = Math.max(back, -out()); });
  assert.equal(inHand().slot, 'RCM');
  assert.ok(back < 0.3 && out() > 1, `ran back at ${back} m/s, goes out at ${out()} m/s`);
});

test('a thumb that turns leads the new man at once', () => {
  const { hold, push, inHand } = squarePass();
  hold(push, 2);
  hold({ x: 0, y: 1 }, 6);
  assert.ok(inHand().velocity.y > 1.2, `runs ${inHand().velocity.y} m/s`);
});

test('and whoever keeps on pushing the old way gets it in the end', () => {
  const { hold, push, inHand, team } = squarePass({ first: [42, -13] });
  hold(push, 14);
  assert.ok(inHand().velocity.x * team.direction < -1.5, `runs ${inHand().velocity.x * team.direction} m/s`);
});

test('the man stays in hand while his foot is in, and while he is as good as anybody', () => {
  const tackling = squarePass({ first: [38.8, -13.5], before: ({ hold }, push) => hold({ ...push, action: 'tackle', footOnly: true }) });
  tackling.hold(tackling.push, 1);
  assert.equal(tackling.inHand().slot, 'LCM');
  const near = squarePass({ slot: 'RCM' });
  near.hold(near.push, 3);
  assert.equal(near.inHand().slot, 'RCM');
});

test('the man the player has just asked for is not taken from him', () => {
  const { hold, push, inHand, session } = squarePass({ slot: 'RCM', before: ({ hold: press }, away) => press({ ...away, action: 'switch' }) });
  const asked = session.selectedId;
  hold(push, 3);
  assert.equal(inHand().id, asked);
});
