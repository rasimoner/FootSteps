const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadScene } = require('./support/simulation-scene.cjs');
const { replay } = require('../src/data/goal-show.json');

const SHOT_AT = 100;

// A film that has these moments: the last seconds before the goal, and if there is one the pass put aside.
const filmOf = (ring, strip = [0, 0]) => {
  const reels = [ring, strip].map(span => ({ span: () => span, count: span[1] > span[0] ? 60 : 0 }));
  return { ring: reels[0], holding: ([from, to]) => reels.find(({ span, count }) => count && span()[0] <= from && span()[1] >= to) ?? null, strip: reels[1] };
};

const storyOf = passAt => ({ steps: [...(passAt == null ? [] : [{ kind: 'pass', time: passAt }]), { kind: 'strike', time: SHOT_AT }], build: passAt == null ? null : { kind: 'pass', time: passAt } });

const secondsOf = shots => shots.reduce((sum, { seconds }) => sum + seconds, 0);

test('a replay lasts four to six seconds, whoever has scored and however long the ball flew', async () => {
  const { planGoalShots } = await loadScene();
  for (const ours of [true, false]) for (const flight of [0.3, 0.55, 0.9, 1.3]) for (const passAt of [SHOT_AT - 7, SHOT_AT - 2, SHOT_AT - 0.8, null]) {
    const netAt = SHOT_AT + flight + 0.08, shots = planGoalShots(storyOf(passAt), { ours, netAt, film: filmOf([SHOT_AT - 5, netAt + 0.5], [SHOT_AT - 7.4, SHOT_AT - 5.6]) });
    const seconds = secondsOf(shots), [least, most] = replay.totalSeconds[ours ? 'ours' : 'theirs'];
    assert.ok(seconds >= least && seconds <= most, `${seconds} s for a flight of ${flight} s and a pass at ${passAt}`);
  }
});

test('a pass that is long gone is shown from the strip put aside, and the strike comes right after it', async () => {
  const { planGoalShots } = await loadScene(), film = filmOf([SHOT_AT - 5, SHOT_AT + 1.2], [SHOT_AT - 7.4, SHOT_AT - 5.6]), [build, strike] = planGoalShots(storyOf(SHOT_AT - 7), { ours: true, netAt: SHOT_AT + 0.7, film });
  assert.equal(build.reel, film.strip);
  assert.ok(build.from < SHOT_AT - 7 && build.to > SHOT_AT - 6);
  assert.ok(strike.from < SHOT_AT && strike.to > SHOT_AT);
});

test('the strike goes over into the ball in the net without a gap, and that is seen for a while', async () => {
  const { planGoalShots } = await loadScene(), netAt = SHOT_AT + 0.7, shots = planGoalShots(storyOf(SHOT_AT - 2), { ours: true, netAt, film: filmOf([SHOT_AT - 5, netAt + 0.5]) }), [, strike, net] = shots;
  assert.equal(net.from, strike.to);
  assert.ok(strike.to - SHOT_AT < 0.2, 'the cut comes at the strike or right after it');
  assert.ok(net.to - netAt >= 0.4, `it is in the net for ${net.to - netAt} s`);
  assert.ok(strike.rateAt(SHOT_AT) <= 0.35 && strike.rateAt(strike.from) > 0.6, 'slow motion at the strike');
});

test('a pass there are no pictures of any more does not leave a hole', async () => {
  const { planGoalShots } = await loadScene(), [build] = planGoalShots(storyOf(SHOT_AT - 9), { ours: true, netAt: SHOT_AT + 0.7, film: filmOf([SHOT_AT - 5, SHOT_AT + 1.2]) });
  assert.equal(build.from, SHOT_AT - 5);
});

test('the strip holds the pass of a goal long after the ring has lost it', async () => {
  const { createGoalFilm, createReplay } = await loadScene(), THREE = await import('three');
  const ball = new THREE.Object3D(), bones = Object.fromEntries(['Hips', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'].map(name => [name, new THREE.Object3D()])), player = { key: 'home:9', bones, model: new THREE.Object3D() }, film = createGoalFilm(createReplay({ frames: 360, minDt: 0.015 }));
  const events = [{ type: 'pass', time: 2, physicsTime: 2, success: true, fromId: 8, toId: 9 }];
  for (let time = 0; time < 12; time += 1 / 50) {
    player.model.position.x = ball.position.x = time;
    film.ring.record({ S: { t: time }, players: [player], ball: { p: ball.position } }, ball);
    film.watch(time >= 2.8 ? events : [], time);
  }
  const reel = film.holding([1.7, 3.3]);
  assert.equal(reel, film.strip);
  assert.ok(Math.abs(reel.posOf('home:9', 2.5).x - 2.5) < 0.05);
  assert.ok(Math.abs(reel.ballAt(2.5).x - 2.5) < 0.05);
});
