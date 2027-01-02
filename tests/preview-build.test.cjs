/* `npm run build:preview` makes a page of scenes to try an unreleased version on a phone. What a player sees must say so
   on every screen, nothing on it may ask for a file of the live game, and it installs nothing that outlives the visit. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { build, buildPreview, ROOT } = require('./support/build.cjs');
const { loadGame } = require('./support/game.cjs');
const { watchesHisTeam, pressesPass, letsGo, runsForBall, usersCarrier, roomAround, goalInView, touchesAnOpponent, standsStill, defendersInHisWay, keeperOffHisLine, afterShot, afterCross, shootsAt, takesBallInTheAir, givesPass, defendersBehind, turnsWithBall, runsAtHisMan, takesPassAlong, winsBallBack, goesRoundKeeper, tacklesOnce, hammersButton, callsSecondMan, throwsIn } = require('./support/preview-scenes.cjs');
const { version } = require('../package.json');
const { pitch, match: { fullSeconds } } = require('../src/data/match-sim.json');

const TO_THE_GOAL = { x: 0.77, y: -0.64 }, BALL_ON_ITS_WAY = ['first-touch', 'one-touch-pass', 'cross-and-header', 'bicycle-kick', 'first-time-volley', 'duel-in-the-air', 'bouncing-ball', 'long-ball'], OPPONENTS_BALL = ['clears-the-cross', 'presses-the-pass', 'defends-by-himself', 'win-it-clean', 'second-man', 'win-it-back'], NOBODYS_BALL = 'loose-ball', DEAD_BALLS = ['quick-throw', 'corner-header-far', 'corner-header', 'corner-camera', 'penalty-camera'], NEAR_MATES = [6, 11], RUNNER = 12;
// What one only watches until the goal, and the scenes that open the save of another one.
const GOALS = ['goal-drive', 'goal-header', 'goal-volley', 'goal-bicycle', 'goal-free-kick', 'goal-late-winner', 'goal-conceded'], RUNAWAYS = ['runaway-after-a-shot-run', 'runaway-after-a-pass-run'], BORROWED = ['goal-bicycle', ...RUNAWAYS];
const LEAST_SECONDS_LEFT = 10, TIMELY_FOR_THE_CROSS = 1.4, NEVER = Infinity;
const git = (...options) => spawnSync('git', options, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
const commit = git('describe', '--always', '--exclude=*', '--abbrev=7', '--dirty=+');
const scripts = built => built.files.filter(file => /\.m?js$/.test(file)).map(file => built.read(file)).join('\n');

test('a preview asks for its own files alone, wherever its folder is put', () => {
  const preview = buildPreview();
  assert.match(preview.read('game.html'), /src="\.\/app\/index-[\w-]+\.js"/);
  for (const file of preview.files.filter(name => /\.(?:html|css|m?js|json)$/.test(name)))
    assert.doesNotMatch(preview.read(file), /["'(`]\/(?:FootSteps|assets|app)\//, `${file} asks for a file outside the preview`);
});

test('a preview says what it is: the version and the commit on both pages, "Önizleme" where the phone shows a name', () => {
  const preview = buildPreview(), game = preview.read('game.html'), manifest = JSON.parse(preview.read('manifest.json'));
  const shown = commit.replace('+', '\\+');
  assert.match(game, new RegExp(`<div class="preview-badge"[^>]*>ÖNİZLEME ${version} · ${shown}</div>`));
  assert.match(game, /<title>ÖNİZLEME /);
  assert.match(game, /name="apple-mobile-web-app-title" content="Önizleme"/);
  assert.match(preview.read('index.html'), new RegExp(`Sürüm <b>${version}</b>, commit <b>${shown}</b>`));
  assert.doesNotMatch(preview.read('index.html'), /%[A-Z_]+%/);
  assert.equal(manifest.short_name, 'Önizleme');
  assert.match(manifest.name, /^ÖNİZLEME /);
});

const opened = (preview, scene) => loadGame({ quiet: true, storage: new Map([['msv4', preview.read(`saves/${scene}.json`)]]) }).api;

test('every scene of the first page has its picture and a match that opens where the scene needs it', async () => {
  const preview = buildPreview();
  const scenes = [...preview.read('index.html').matchAll(/\{id:'([\w-]+)'/g)].map(match => match[1]);
  assert.deepEqual(scenes, ['choose-your-celebration', 'calm-before-the-keeper', ...GOALS, ...RUNAWAYS, 'turn-with-ball', 'corner-camera', 'corner-header-far', 'corner-header', 'penalty-camera', 'cross-and-header', 'bicycle-kick', 'first-time-volley', 'clears-the-cross', 'duel-in-the-air', 'presses-the-pass', 'out-of-pressure', 'has-a-go-from-far', 'defends-by-himself', 'loose-ball', 'win-it-clean', 'second-man', 'quick-throw', 'break-the-line', 'win-it-back', 'beat-the-keeper', 'sharp-turn', 'beat-your-man', 'first-touch', 'passing-triangle', 'through-ball', 'one-touch-pass', 'curled-shot', 'bouncing-ball', 'long-ball', 'choose-your-corner', 'one-on-one', 'long-shot', 'stop-and-turn-away', 'under-pressure', 'shoulder-to-shoulder', 'shield-the-ball', 'run-stop-turn', 'shot', 'running-pass', 'heel-pass', 'open-play', 'career']);
  for (const scene of scenes) assert.ok(preview.files.includes(`pictures/${scene}.jpg`), `${scene} has a picture`);
  assert.deepEqual(preview.files.filter(file => file.startsWith('saves/')).sort(), scenes.filter(scene => scene !== 'career' && !BORROWED.includes(scene)).map(scene => `saves/${scene}.json`).sort());
  for (const scene of ['open-play', ...GOALS.filter(id => !BORROWED.includes(id)), ...DEAD_BALLS, NOBODYS_BALL, ...OPPONENTS_BALL, ...BALL_ON_ITS_WAY]) assert.ok(opened(preview, scene).M.pause, `${scene} waits for the first touch`);
  for (const scene of scenes.filter(id => !['open-play', 'career', ...GOALS, ...RUNAWAYS, ...DEAD_BALLS, NOBODYS_BALL, ...OPPONENTS_BALL, ...BALL_ON_ITS_WAY].includes(id))) {
    const { simulation, pause } = opened(preview, scene).M;
    assert.ok(pause && usersCarrier(simulation), `${scene} waits with the ball at the feet of the user's player`);
  }
  for (const scene of ['stop-and-turn-away', 'turn-with-ball', 'run-stop-turn']) assert.ok(roomAround(opened(preview, scene).M.simulation) > 12, `${scene}: he has room to run and turn`);
  const api = opened(preview, 'shot');
  assert.ok(await goalInView(api, api.M.simulation), 'a phone held upright shows both posts from the first picture of the shot scene on');
});

test('every scene opens at the score of its match, and no goal is told a second time once it goes on', () => {
  const preview = buildPreview(), saves = preview.files.filter(file => file.startsWith('saves/'));
  for (const save of saves) {
    const api = opened(preview, save.slice('saves/'.length, -'.json'.length)), { simulation, userHome } = api.M, { user, opponent } = simulation.match.score, score = userHome ? [user, opponent] : [opponent, user];
    assert.deepEqual([api.M.hg, api.M.ag], score, `${save} as it opens`);
    api.consumeExperimentalEvents();
    assert.deepEqual([api.M.hg, api.M.ag], score, `${save} as it goes on`);
  }
});

test('no scene is broken off by half time before the player has had a go', () => {
  const preview = buildPreview();
  for (const save of preview.files.filter(file => file.startsWith('saves/'))) {
    const api = opened(preview, save.slice('saves/'.length, -'.json'.length)), { match, matchTime, clock } = api.M.simulation;
    const secondsLeft = (fullSeconds / 2 * match.half - matchTime) * clock.durationSeconds / fullSeconds;
    assert.ok(secondsLeft > LEAST_SECONDS_LEFT, `${save}: ${secondsLeft.toFixed(1)} s left of the half`);
    api.consumeExperimentalEvents();
    assert.notEqual(api.M.reason, 'half', `${save}: the second half is under way`);
  }
});

test('in the two scenes of body contact an opponent is at him within a second and a half', () => {
  const preview = buildPreview();
  assert.ok(touchesAnOpponent(opened(preview, 'shoulder-to-shoulder'), { stick: { x: 1, y: 0 }, seconds: 1.5 }), 'they run shoulder to shoulder');
  assert.ok(touchesAnOpponent(opened(preview, 'shield-the-ball'), { stick: { x: 0, y: 0 }, seconds: 1.5 }), 'he leans on his back');
});

test('the computer goes to the man a pass is meant for, waits before him and wins the ball with the first foot it puts in', () => {
  const { presser, passSeconds, isShut, tackles, isFoul, hasStarMove } = pressesPass(opened(buildPreview(), 'presses-the-pass'), 6);
  assert.ok(presser.metresLater < presser.metres - 1, `${presser.metres.toFixed(1)} m from him as the pass is struck, ${presser.metresLater.toFixed(1)} m ${passSeconds.toFixed(1)} s later`);
  assert.ok(isShut, 'somebody else is in the way of a short pass');
  assert.deepEqual(tackles, [{ kind: 'standing', result: 'won' }]);
  assert.ok(!isFoul && !hasStarMove, 'no whistle and no replay comes in between');
});

test('the computer plays out of midfield: whoever is pressed gives it to a team-mate, and three passes later the ball is far up the pitch', () => {
  const { events, gainedMetres, isLost } = watchesHisTeam(opened(buildPreview(), 'out-of-pressure'), 8), passes = events.filter(({ type, teamId, success }) => type === 'pass' && teamId === 'user' && success);
  assert.ok(!isLost && passes.length >= 3 && gainedMetres > 15, `${passes.length} passes, ${gainedMetres.toFixed(0)} m, lost: ${isLost}`);
});

test('the computer alone before the keeper comes near and places it past him', () => {
  const { events } = watchesHisTeam(opened(buildPreview(), 'calm-before-the-keeper'), 7), shot = events.find(({ type }) => type === 'shot');
  assert.ok(shot.style === 'placed' && shot.distance < 15, `${shot.style} from ${shot.distance.toFixed(0)} m`);
  assert.ok(events.some(({ type }) => type === 'goal'));
});

test('the computer has a go from far out', () => {
  const shot = watchesHisTeam(opened(buildPreview(), 'has-a-go-from-far'), 7).events.find(({ type }) => type === 'shot');
  assert.ok(shot.distance > 20, `${shot.distance.toFixed(0)} m`);
});

test('the man in his hand wins the ball by himself while the player does nothing', () => {
  assert.deepEqual(letsGo(opened(buildPreview(), 'defends-by-himself'), 6), { isWon: true, isFoul: false, isByHisMan: true });
});

test('he gets a ball that rolls free when the stick points at it, a little off too, walking on or running', () => {
  for (const offDegrees of [-15, 0, 15]) for (const run of [false, true]) assert.ok(runsForBall(opened(buildPreview(), 'loose-ball'), { offDegrees, run, seconds: 4 }), `${offDegrees} degrees off${run ? ', running' : ''}`);
});

test('a foot put in once the ring round the ball is lit wins it cleanly, by a thumb that is a little off and a finger that is a little late or early too; one put in long before it, or a button hammered all the time, does not', () => {
  const preview = buildPreview(), tackles = plan => tacklesOnce(opened(preview, 'win-it-clean'), { seconds: 4, ...plan });
  for (const offDegrees of [-15, 0, 15]) for (const stepsLate of [0, 3, 6]) assert.deepEqual(tackles({ stepsLate, offDegrees }), { isWon: true, isFoul: false }, `${stepsLate} steps after it has lit up, ${offDegrees} degrees off`);
  for (const afterSeconds of [0.4, 0.5, 0.6]) assert.deepEqual(tackles({ afterSeconds }), { isWon: true, isFoul: false }, `after ${afterSeconds} s, before it has lit up`);
  for (const afterSeconds of [0, 0.2, 0.3]) assert.equal(tackles({ afterSeconds }).isWon, false, `after ${afterSeconds} s`);
  for (const everySeconds of [0.1, 0.2, 0.3]) assert.equal(hammersButton(opened(preview, 'win-it-clean'), { everySeconds, seconds: 4 }).isWon, false, `a press every ${everySeconds} s`);
});

test('one press of the second man button brings a team-mate to the ball, who wins it; nobody is called by himself', () => {
  const preview = buildPreview(), calls = plan => callsSecondMan(opened(preview, 'second-man'), { seconds: 7, ...plan });
  for (const afterSeconds of [0, 0.3, 0.6]) {
    const { isWon, helpers } = calls({ afterSeconds });
    assert.ok(isWon && helpers.length === 1, `called after ${afterSeconds} s`);
  }
  assert.deepEqual(calls({}), { isWon: false, helpers: [] });
});

test('a throw asked for at once is in play in a second and a half, and the stick chooses whom it goes to', () => {
  const preview = buildPreview(), throws = plan => throwsIn(opened(preview, 'quick-throw'), plan);
  for (const afterSeconds of [0, 0.4, 0.8]) assert.ok(throws({ afterSeconds }).seconds < 1.5, `pressed after ${afterSeconds} s`);
  const [nobody, left, right] = [undefined, { x: -0.7, y: 0.7 }, { x: 0.7, y: 0.7 }].map(stick => throws({ stick, afterSeconds: 0.3, onceAsked: true }));
  assert.equal(new Set([nobody, left, right].map(({ toId }) => toId)).size, 3);
  for (const { seconds } of [nobody, left, right]) assert.ok(seconds < 2, `${seconds} s`);
});

test('a through ball in time breaks the flat line, along the grass or over it; a late one is cut out', () => {
  const preview = buildPreview(), gives = (afterSeconds, power) => {
    const api = opened(preview, 'break-the-line'), { touch } = givesPass(api, { kind: 'through', afterSeconds, power });
    return { toId: touch?.toId, behind: touch && defendersBehind(api.M.simulation, touch.fromPos) };
  };
  for (const power of [0.1, 0.5]) for (const afterSeconds of [0.2, 0.5, 0.8]) assert.deepEqual(gives(afterSeconds, power), { toId: RUNNER, behind: 0 }, `after ${afterSeconds} s for ${power}`);
  for (const power of [0.1, 0.5]) assert.notEqual(gives(1.4, power).toId, RUNNER, 'too late');
});

test('the ball is won back by who presses and puts his foot in as the ring lights up, while a team-mate covers behind him; hardly by who jabs at it, and not by who waits', () => {
  const preview = buildPreview(), defends = plan => winsBallBack(opened(preview, 'win-it-back'), { seconds: 5, ...plan }), wins = tries => tries.filter(({ isWon }) => isWon).length;
  const starts = [0, 0.2, 0.4, 0.6, 0.8, 1], inTime = starts.map(afterSeconds => defends({ presses: true, afterSeconds })), hasty = starts.map(afterSeconds => defends({ presses: true, isHasty: true, afterSeconds }));
  assert.ok(inTime[0].isCovered, 'a team-mate is behind him');
  assert.ok(wins(inTime) >= starts.length - 1, `won back ${wins(inTime)} times out of ${starts.length}`);
  assert.ok(wins(hasty) < wins(inTime), `jabbing at it won it ${wins(hasty)} times`);
  assert.equal(defends({ presses: false }).isWon, false);
});

test('who steps aside in time gets round the keeper; too late or straight at him, and he has the ball', () => {
  const preview = buildPreview(), goes = plan => goesRoundKeeper(opened(preview, 'beat-the-keeper'), plan);
  for (const metres of [3.5, 4]) assert.equal(goes({ metres, side: 1 }), 'goal', `aside at ${metres} m`);
  for (const metres of [0, 2.2]) assert.notEqual(goes({ metres, side: 1 }), 'goal', `aside at ${metres} m`);
});

test('he turns away from the man who comes at him, sooner to the side than right round', () => {
  const preview = buildPreview(), turns = (to, run) => turnsWithBall(opened(preview, 'sharp-turn'), { from: { x: 1, y: 0, run }, to: { ...to, run }, afterSeconds: 1, longestSeconds: 2.5 });
  const round = turns({ x: -1, y: 0 }), aside = turns({ x: 0, y: -1 }), sprinting = turns({ x: -1, y: 0 }, true);
  for (const { isHis } of [round, aside, sprinting]) assert.ok(isHis, 'the ball goes with him');
  assert.ok(aside.seconds < round.seconds && round.seconds < sprinting.seconds, `${aside.seconds} s aside, ${round.seconds} s right round, ${sprinting.seconds} s from a sprint`);
});

test('a move in time takes him past the man who comes at him; too early, too late or none at all, and the ball is lost', () => {
  const preview = buildPreview(), runs = move => runsAtHisMan(opened(preview, 'beat-your-man'), { seconds: 2.7, ...move });
  for (const [kind, metres] of [['stepover', 3.5], ['roulette', 3], ['rainbow', 4.2]]) assert.deepEqual(runs({ kind, metres }), { isHis: true, isPast: true }, `${kind} at ${metres} m`);
  for (const move of [{}, { kind: 'stepover', metres: 5 }, { kind: 'stepover', metres: 1.5 }]) assert.equal(runs(move).isHis, false, JSON.stringify(move));
});

test('he takes the pass along the way the stick shows and has the ball a second later', () => {
  const preview = buildPreview();
  for (const stick of [{ x: 1, y: 0 }, { x: 0.7, y: -0.7 }, { x: 0, y: -1 }, { x: -1, y: 0 }]) {
    const { speed, isHis } = takesPassAlong(opened(preview, 'first-touch'), stick);
    assert.ok(isHis && speed > 3, `${JSON.stringify(stick)}: ${speed.toFixed(1)} m/s`);
  }
});

test('in the triangle the ball goes to the near man he shows, and to one of the two when he shows nobody', () => {
  const preview = buildPreview(), gives = press => givesPass(opened(preview, 'passing-triangle'), press);
  for (const power of [0.1, 0.5]) {
    for (const mateId of NEAR_MATES) assert.equal(gives({ mateId, afterSeconds: 0.3, power }).touch.toId, mateId, `shown ${mateId}`);
    for (const afterSeconds of [0.3, 0.8]) assert.ok(NEAR_MATES.includes(gives({ afterSeconds, power }).touch.toId), `nobody shown, after ${afterSeconds} s`);
  }
});

test('the through ball meets the man ahead behind the defence, along the grass after a short press and over them after a long one', () => {
  const preview = buildPreview();
  for (const [afterSeconds, power, lofted] of [[0, 0.1, false], [0.2, 0.1, false], [0.2, 0.5, true], [0.4, 0.5, true]]) {
    const api = opened(preview, 'through-ball'), { pass, touch } = givesPass(api, { kind: 'through', afterSeconds, power });
    assert.deepEqual([!!pass.lofted, touch.toId], [lofted, RUNNER], `pressed after ${afterSeconds} s for ${power}`);
    assert.equal(defendersBehind(api.M.simulation, touch.fromPos), 0, `${afterSeconds} s: only the keeper is left`);
  }
});

test('the pass that is coming is played on without a touch when the pass is pressed before, and taken otherwise', () => {
  const preview = buildPreview(), first = afterSeconds => givesPass(opened(preview, 'one-touch-pass'), { afterSeconds, power: 0.1 });
  for (const afterSeconds of [0, 0.3, 0.6]) {
    const { pass, touchBefore, touch } = first(afterSeconds);
    assert.ok(pass && !touchBefore, `pressed after ${afterSeconds} s`);
    assert.equal(touch.toId, pass.toId, 'and a team-mate has it');
  }
  assert.equal(first(Infinity).pass, undefined);
});

test('a placed shot curls round the keeper into the far corner more often than one struck straight there, and neither is sure', () => {
  const preview = buildPreview(), { simulation } = opened(preview, 'curled-shot').M;
  assert.equal(defendersInHisWay(simulation).length, 0, 'the way to the goal is open');
  const goals = kind => [0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2].filter(afterSeconds => shootsAt(opened(preview, 'curled-shot'), { metresToTheRight: -3, afterSeconds, power: 0.3, kind }) === 'goal').length;
  const [placed, straight] = [goals('placed'), goals()];
  assert.ok(placed > straight && placed < 8, `${placed} and ${straight} of 8`);
});

test('the ball bounces up to him: he strikes it as it comes when the shot was let go before, and takes it down otherwise', () => {
  const preview = buildPreview(), takes = shotAfterSeconds => takesBallInTheAir(opened(preview, 'bouncing-ball'), { shotAfterSeconds, seconds: 4 });
  for (const afterSeconds of [0, 0.4, 0.8]) {
    const { shot, goal, save } = takes(afterSeconds);
    assert.match(shot?.style ?? 'none', /^(?:halfVolley|volley)$/, `let go after ${afterSeconds} s`);
    assert.ok(goal ?? save, 'and it goes at the goal');
  }
  const { touch, shot } = takes(Infinity);
  assert.ok(touch.success && touch.kind === 'foot' && !shot);
});

test('the long ball comes down to the chest of a man with room around him', () => {
  const { touch } = takesBallInTheAir(opened(buildPreview(), 'long-ball'), { shotAfterSeconds: Infinity, seconds: 4 });
  assert.ok(touch.success && touch.kind === 'chest', `${touch.kind} at ${touch.height} m`);
});

test('from the side of the box, with only the keeper before him, the player chooses the corner and both can be a goal', () => {
  const save = scene => opened(buildPreview(), scene), { simulation } = save('choose-your-corner').M, { position } = usersCarrier(simulation);
  assert.ok(Math.abs(position.y) > 10 && pitch.length / 2 - Math.abs(position.x) < 12, 'he stands to the side, inside the box');
  assert.equal(defendersInHisWay(simulation).length, 0, 'the way to the goal is open');
  const shoots = (metresToTheRight, afterSeconds) => shootsAt(save('choose-your-corner'), { metresToTheRight, afterSeconds, power: 0.6 });
  assert.equal(shoots(-3, 0.4), 'goal', 'the far corner is open at once');
  assert.equal(shoots(0, 0.4), 'save', 'the middle never is');
  assert.equal(shoots(3, 0.4), 'save', 'the keeper stands at the near post');
  assert.equal(shoots(3, 1.2), 'goal', 'the near corner opens when he comes closer');
});

test('one on one the keeper comes out to him, and nobody else is between them', () => {
  const scene = opened(buildPreview(), 'one-on-one');
  assert.equal(defendersInHisWay(scene.M.simulation).length, 0, 'the way to the goal is open');
  assert.ok(keeperOffHisLine(scene, { stick: TO_THE_GOAL, seconds: 2.9 }) > 4, 'he is well before his goal by then');
});

test('a shot from far out is saved by a keeper who stands ready', () => {
  const { shot, save } = afterShot(opened(buildPreview(), 'long-shot'), { stick: TO_THE_GOAL, power: 0.7 });
  assert.ok(shot.distance > 20 && shot.keeper.set, `${shot.distance.toFixed(0)} m, set: ${shot.keeper.set}`);
  assert.equal(save?.type, 'save');
});

test('one tap for the cross in the air heads it at the corner that the stick shows, and without a tap he does not shoot', () => {
  const headed = (y, tapAt = TIMELY_FOR_THE_CROSS) => afterCross(opened(buildPreview(), 'cross-and-header'), { stick: { x: 0, y }, tapAt }), corners = [-1, 1].map(y => headed(y).shot);
  assert.deepEqual(corners.map(shot => [shot?.style, Math.sign(shot?.toPos.y)]), [['header', -1], ['header', 1]]);
  assert.ok(headed(-1).goal, 'it goes in on the near side');
  assert.equal(headed(-1, 0).shot?.style, 'header');
  assert.notEqual(headed(-1, NEVER).shot?.style, 'header');
});

test('in the scene of pressure two opponents close in on him, and who does nothing soon loses the ball', () => {
  const { nearest, seconds } = standsStill(opened(buildPreview(), 'under-pressure'), 8);
  assert.ok(nearest.every(metres => metres < 1.2), `the two have come to ${nearest.map(metres => metres.toFixed(1))} m`);
  assert.ok(seconds > 2 && seconds < 6, `he has the ball for ${seconds} s`);
});

test('a preview keeps its things under names of its own, and has no offline worker and no laboratory', () => {
  const preview = buildPreview();
  assert.match(scripts(preview), /onizleme:/);
  assert.doesNotMatch(scripts(preview), /serviceWorker\.register|caches\.(?:open|delete|keys)/);
  assert.deepEqual(preview.files.filter(file => /^(?:sw\.js|lab)/.test(file)), []);
});

test('the release has none of it', () => {
  const release = build();
  assert.ok(release.files.includes('sw.js'));
  assert.deepEqual(release.files.filter(file => /^(?:game\.html|pictures|saves)/.test(file)), []);
  assert.doesNotMatch(release.read('index.html'), /preview-badge|ÖNİZLEME/);
  assert.doesNotMatch(release.read('manifest.json'), /nizleme/i);
  for (const file of release.files.filter(name => name.endsWith('.css'))) assert.doesNotMatch(release.read(file), /preview-badge/);
  assert.match(scripts(release), /serviceWorker\.register/);
  assert.doesNotMatch(scripts(release), /onizleme/);
});
