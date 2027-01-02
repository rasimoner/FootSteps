/* The scenes of the preview page that show what comes after a goal: each of them has its goal, of its own kind, a few seconds after the first
   touch, and the two recordings of the ball that ran away open a scene that is there already. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPreview } = require('./support/build.cjs');
const { loadGame } = require('./support/game.cjs');
const { loadScene } = require('./support/simulation-scene.cjs');
const { watchesHisTeam, shootsAt } = require('./support/preview-scenes.cjs');

const BEFORE_THE_GOAL_SECONDS = [5, 8], CROSS_IN_THE_AIR_SECONDS = [2, 8], LAST_MINUTES_SECONDS = 85 * 60;
const KINDS = { 'calm-before-the-keeper': 'placed', 'goal-drive': 'drive', 'goal-header': 'header', 'goal-volley': 'volley', 'goal-free-kick': 'freeKick', 'goal-late-winner': 'drive', 'goal-conceded': 'drive' };

const opened = (preview, scene) => loadGame({ quiet: true, storage: new Map([['msv4', preview.read(`saves/${scene}.json`)]]) }).api;

// The goal that is scored in a scene in which one only watches, how long after the first touch, and its story.
async function goalIn(preview, scene) {
  const { tellGoal } = await loadScene(), api = opened(preview, scene), { simulation } = api.M, begins = simulation.time;
  const goal = watchesHisTeam(api, BEFORE_THE_GOAL_SECONDS[1]).events.find(({ type }) => type === 'goal');
  assert.ok(goal, `${scene}: no goal`);
  return { goal, seconds: goal.time - begins, story: tellGoal(simulation.events, goal) };
}

test('every scene of a goal shows one of its kind five to eight seconds after the first touch', async () => {
  const preview = buildPreview(), [least, most] = BEFORE_THE_GOAL_SECONDS;
  for (const [scene, kind] of Object.entries(KINDS)) {
    const { goal, seconds, story } = await goalIn(preview, scene);
    assert.equal(story.kind, kind, scene);
    assert.ok(seconds >= least && seconds <= most, `${scene}: the goal comes after ${seconds.toFixed(1)} s`);
    assert.equal(goal.teamId, scene === 'goal-conceded' ? 'opponent' : 'user', scene);
  }
});

// The cross is on its way already: it is the scene in which the player kicks it himself.
test('the computer scores with a bicycle kick from the cross that is there for the player', async () => {
  const { seconds, story } = await goalIn(buildPreview(), 'bicycle-kick'), [least, most] = CROSS_IN_THE_AIR_SECONDS;
  assert.equal(story.kind, 'bicycle');
  assert.ok(seconds >= least && seconds <= most, `${seconds.toFixed(1)} s`);
  assert.match(buildPreview().read('index.html'), /\{id:'goal-bicycle',save:'bicycle-kick'/);
});

test('the late winner puts his team in front in the last minutes', async () => {
  const { goal: { matchTime, score } } = await goalIn(buildPreview(), 'goal-late-winner');
  assert.ok(matchTime >= LAST_MINUTES_SECONDS, `${Math.floor(matchTime / 60)}'`);
  assert.equal(score.user - score.opponent, 1);
});

test('where he may choose his celebration he has to shoot only, sooner or later, a little left or right', () => {
  const preview = buildPreview();
  for (const metresToTheRight of [-1.5, 0, 1.5]) for (const afterSeconds of [0.2, 0.6, 1])
    assert.equal(shootsAt(opened(preview, 'choose-your-celebration'), { metresToTheRight, afterSeconds, power: 0.35, kind: 'normal' }), 'goal', `${metresToTheRight} m to the right after ${afterSeconds} s`);
});

test('the recordings of the ball that ran away open a scene of the page with other keys', () => {
  const preview = buildPreview(), page = preview.read('index.html');
  const scenes = [...page.matchAll(/\{id:'(runaway-[\w-]+)',save:'([\w-]+)'.*keys:\[([^\]]+)\]/g)];
  assert.equal(scenes.length, 2);
  for (const [, , save, keys] of scenes) { assert.ok(preview.files.includes(`saves/${save}.json`)); assert.match(keys, /'Arrow\w+','KeyE'/); }
});
