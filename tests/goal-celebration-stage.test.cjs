const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadScene } = require('./support/simulation-scene.cjs');
const { frameAfterGoal, FRAME_SECONDS } = require('./support/goal-frame.cjs');
const GOAL_SHOW = require('../src/data/goal-show.json');

const KINDS = Object.keys(GOAL_SHOW.choice.names), SEEDS = Array.from({ length: 12 }, (_, index) => index + 1);
const { ours } = GOAL_SHOW.timing, CUTS_AT = GOAL_SHOW.timing.liveSeconds, WIDE = 16 / 9, TALL = 9 / 19, LINE = 52.5;
const apart = (left, right) => Math.hypot(left.x - right.x, left.z - right.z);

/* Plays a celebration from the goal to its end and says at every picture how everybody stands and what the camera sees. */
function playCelebration(api, { seed, kind, aspect = WIDE, scoresFrom, everybodyComes, watch }) {
  const { frame, goal, ballAt } = frameAfterGoal(api, seed, { scoresFrom }), stage = api.createCelebrationStage(frame, { goal, kind, ours: true, ballAt, everybodyComes }), camera = api.createCelebrationCamera(aspect);
  const from = goal.time + CUTS_AT, actsAt = goal.time + ours.actsAtSeconds, until = actsAt + ours.actSeconds;
  camera.plan({ from, actsAt, until, kind }, stage);
  for (let time = goal.time; time < until; time += FRAME_SECONDS) {
    camera.searchOn(stage);
    camera.clearTheWay(stage);
    if (time >= actsAt && stage.actsAt == null) stage.celebrate(kind);
    const before = stage.walkers.map(({ x, z, heading }) => ({ x, z, heading }));
    stage.advance(time);
    watch({ stage, time, before, since: time - goal.time, shot: time >= from ? camera.shot(stage) : null, place: camera.place });
  }
}

test('nobody comes before the scorer, whatever he does and wherever he has scored from', async () => {
  const api = await loadScene(), hidden = [], cut = [];
  for (const kind of KINDS) for (const seed of SEEDS) {
    let first = null;
    playCelebration(api, { seed, kind, aspect: seed % 2 ? WIDE : TALL, watch({ stage, shot, place }) {
      if (!shot) return;
      first ??= place;
      if (place !== first) cut.push(`${kind} ${seed}`);
      const { x, z, gesture } = stage.scorer, men = stage.walkers.filter(walker => walker !== stage.scorer).map(walker => ({ x: walker.x, z: walker.z, height: GOAL_SHOW.bodies.height }));
      const points = GOAL_SHOW.bodies.scorerHeights.map(height => ({ x, y: height - GOAL_SHOW.bodies.kneelsMetres * (gesture?.onKnees ?? 0), z }));
      if (points.some(point => api.isHidden(shot.position, point, { men }))) hidden.push(`${kind} ${seed}`);
    } });
  }
  assert.deepEqual([...new Set(hidden)], []);
  assert.ok(new Set(cut).size <= KINDS.length * SEEDS.length * 0.05, `the camera jumps in ${[...new Set(cut)]}`);
});

test('after a late winner the whole team runs to him, and still nobody comes before him', async () => {
  const api = await loadScene(), isMate = stage => stage.walkers.filter(walker => walker.isMate && !walker.isKeeper && walker !== stage.scorer);
  const metresAtTheEnd = everybodyComes => SEEDS.map(seed => {
    let end = null;
    playCelebration(api, { seed, kind: 'kneeSlide', everybodyComes, watch({ stage, shot }) {
      end = stage;
      if (!shot) return;
      const { x, z, gesture } = stage.scorer, men = stage.walkers.filter(walker => walker !== stage.scorer).map(walker => ({ x: walker.x, z: walker.z, height: GOAL_SHOW.bodies.height }));
      for (const height of GOAL_SHOW.bodies.scorerHeights) assert.ok(!api.isHidden(shot.position, { x, y: height - GOAL_SHOW.bodies.kneelsMetres * (gesture?.onKnees ?? 0), z }, { men }), `hidden with seed ${seed}`);
    } });
    return isMate(end).reduce((sum, mate) => sum + apart(mate, end.scorer), 0) / isMate(end).length;
  });
  const usual = metresAtTheEnd(false), late = metresAtTheEnd(true);
  for (const [index, metres] of late.entries()) assert.ok(metres < usual[index] - 2, `seed ${SEEDS[index]}: ${metres.toFixed(1)} m instead of ${usual[index].toFixed(1)}`);
});

test('a scorer who has tapped it in under the bar comes out of the goal within two seconds', async () => {
  const api = await loadScene(), KIND = 'raiseBothArms', stuck = [];
  for (const seed of SEEDS) {
    let last = null;
    playCelebration(api, { seed, kind: KIND, scoresFrom: [0.3, 1.5], watch({ stage, since }) { if (since < 2) last = Math.abs(stage.scorer.x); } });
    if (last > LINE - 1.5) stuck.push(`${seed}: ${(LINE - last).toFixed(1)} m`);
  }
  assert.deepEqual(stuck, []);
});

test('nobody is set somewhere else, and nobody goes through another', async () => {
  const api = await loadScene();
  for (const kind of KINDS) for (const seed of SEEDS.slice(0, 6)) playCelebration(api, { seed, kind, watch({ stage, before, since }) {
    stage.walkers.forEach((walker, index) => assert.ok(apart(walker, before[index]) < 10 * FRAME_SECONDS + 1e-6, `${kind} ${seed}: ${walker.id} leaps ${apart(walker, before[index])} m after ${since} s`));
    for (const [index, left] of stage.walkers.entries()) for (const right of stage.walkers.slice(index + 1)) assert.ok(apart(left, right) > 0.6, `${kind} ${seed}: ${left.id} and ${right.id} are ${apart(left, right)} m apart after ${since} s`);
  } });
});

test('everybody starts from where the last state of the match has him', async () => {
  const api = await loadScene(), { frame, goal, ballAt } = frameAfterGoal(api, 3), stage = api.createCelebrationStage(frame, { goal, kind: 'openArms', ours: true, ballAt });
  const players = frame.players.map(player => ({ id: player.id, position: { x: player.position.x, y: 0, z: player.position.y }, strike: null }));
  for (const [index, shown] of stage.present(players).entries()) assert.deepEqual(shown.position, players[index].position);
});

test('a scorer whose team is behind takes the ball out of the net and hurries back with it', async () => {
  const api = await loadScene();
  let held = null, last = null;
  playCelebration(api, { seed: 5, kind: 'fetchBall', scoresFrom: [4, 7], watch({ stage }) { held ??= stage.grip?.weight === 1 ? stage.scorer.x : null; last = stage.scorer; } });
  assert.ok(held != null, 'he has it in his hands');
  assert.ok(Math.abs(last.x) < Math.abs(held), 'and is on his way back');
});

test('the one he slaps hands with stands before him when their hands meet', async () => {
  const api = await loadScene(), SLAP_SECONDS = 0.92;
  let met = null;
  playCelebration(api, { seed: 4, kind: 'highFive', watch({ stage, time }) { if (stage.scorer.gesture && met == null && time - stage.scorer.gesture.time >= SLAP_SECONDS) met = { metres: apart(stage.greeters[0], stage.scorer), facing: Math.cos(stage.greeters[0].heading - stage.scorer.heading) }; } });
  assert.ok(met.metres > 0.95 && met.metres < 1.5, `they are ${met.metres} m apart`);
  assert.ok(met.facing < -0.8, 'they look at each other');
});

test('a beaten keeper who has not got up by the goal stays on the grass instead of standing at once', async () => {
  const api = await loadScene(), { frame, goal, ballAt } = frameAfterGoal(api, 2), keeper = frame.players.find(({ slot, teamId }) => slot === 'GK' && teamId !== goal.teamId);
  const grounded = { ...keeper, duel: { state: 'grounded', untilTick: 0 }, keeperPresentation: { attempts: [{ technique: 'dive', startsAt: goal.time - 0.8 }] } };
  const stage = api.createCelebrationStage({ ...frame, players: frame.players.map(player => player === keeper ? grounded : player) }, { goal, kind: 'openArms', ours: true, ballAt });
  stage.advance(goal.time + 3);
  const walker = stage.walkers.find(({ id }) => id === keeper.id);
  assert.ok(stage.isLow(walker));
  assert.equal(walker.gesture, null);
  assert.deepEqual([walker.x, walker.z], [keeper.position.x, keeper.position.y]);
});
