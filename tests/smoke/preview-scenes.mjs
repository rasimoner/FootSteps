/* The preview page (`npm run build:preview`) as it is used on a phone, upright and on its side: every scene opens and
   starts, and the Player scenes answer to the first touch with the strike they are there for. What was struck is read
   from the match the browser saved. A phone's frame around the page is not part of this.
     npm run smoke:preview [-- folder=dist-preview]     PREVIEW_SHOTS=<folder> keeps a picture of each scene. */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { pagesServer } from './pages-server.mjs';
import { playsTheBallInTheAir } from './scenes-in-the-air.mjs';
import { scenesOfGoals } from './goal-scenes.mjs';
import { showsHisRestarts } from './restart-camera-scenes.mjs';
import { goesAsFastAsItsButton, playsAtItsOwnSpeed, scenesWithoutButtons } from './scenes-without-buttons.mjs';
import { AT_REST, AT_HIM, LEFT, RIGHT, DOWN, STRIKES } from './scene-strikes.mjs';

const require = createRequire(import.meta.url), { loadGame } = require('../support/game.cjs'), { holds, usersCarrier } = require('../support/preview-scenes.cjs');
const { pitch } = require('../../src/data/match-sim.json');
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const folder = process.argv[2] ?? 'dist-preview', shots = process.env.PREVIEW_SHOTS;
const POSITIONS = { upright: { width: 390, height: 844 }, sideways: { width: 844, height: 390 } };
const TAP_MILLISECONDS = 100, BY_ITSELF_SECONDS = 1, RUN_MILLISECONDS = 1200, STOP_MILLISECONDS = 1400, TURN_MILLISECONDS = 1000, TURN_ROUND_MILLISECONDS = 1600, SHOULDER_MILLISECONDS = 1600, SHIELD_MILLISECONDS = 100, PRESSED_MILLISECONDS = 6000, BOUNCE_MILLISECONDS = 3200, LONG_BALL_MILLISECONDS = 4000, SLIDE_PIXELS = 40, RUN_ON_MILLISECONDS = 1000, BACK_AGAIN_MILLISECONDS = 3000, AT_HIS_MAN_MILLISECONDS = 1200, PAST_HIM_MILLISECONDS = 1300, PASS_AND_RUN_MILLISECONDS = 2200, SLOWEST_ANSWER_MILLISECONDS = 2000;
const PRESS_MILLISECONDS = 1000, BETWEEN_PRESSES_MILLISECONDS = 150, TACKLE_MILLISECONDS = 800, AT_THE_KEEPER_MILLISECONDS = 1600, ASIDE_MILLISECONDS = 800, GLANCE_MILLISECONDS = 50, LONGEST_GLANCES = 80, HELP_MILLISECONDS = 2500, THROW_MILLISECONDS = 1700, REACTION_MILLISECONDS = 350, RING_PIXELS = { least: 16, most: 22 };
const BODIES_APART_METRES = 0.35, NEAR_A_POST_METRES = 2, OFF_HIS_LINE_METRES = 3, ASIDE_METRES = 1.5;

const server = await pagesServer(folder, { port: 0 });
const browser = await chromium.launch({ executablePath: process.env.SMOKE_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (shots) mkdirSync(shots, { recursive: true });

async function openPage(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: shots ? 2 : 1, isMobile: true, hasTouch: true });
  context.setDefaultTimeout(45000);
  await context.addInitScript(() => { window.trembles = []; navigator.vibrate = milliseconds => window.trembles.push(milliseconds) > 0; });
  const page = await context.newPage();
  await page.clock.install();
  page.errors = [];
  page.on('pageerror', error => page.errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) page.errors.push(`${response.status()} ${response.url()}`); });
  await page.goto(server.url);
  assert.match(await page.locator('main').innerText(), new RegExp(`${version}, commit [0-9a-f]{7}`));
  return page;
}

const game = page => page.frameLocator('#field');
const surface = page => game(page).locator('[data-sim-scene]');
const tick = async page => Number(await surface(page).getAttribute('data-sim-tick'));
const cardOf = (page, scene) => page.locator('#scenes button').filter({ has: page.locator(`img[src="pictures/${scene}.jpg"]`) });
const picture = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });

async function until(page, holds, what) {
  for (let tries = 0; tries < 200; tries++) { if (await holds()) return; await page.waitForTimeout(100); }
  assert.fail(what);
}

const ATTACKING = ['stick', 'shoot', 'pass'], DEFENDING = ['stick', 'run', 'pass', 'slide'];

async function openPlayerScene(page, scene, controls = ATTACKING) {
  await cardOf(page, scene).tap();
  await game(page).locator('.sim-scene-full[data-mode=player]').waitFor();
  await waitsForTheFirstTouch(page, controls);
}

async function waitsForTheFirstTouch(page, controls = ATTACKING) {
  await page.locator('#hint').waitFor();
  await playsAtItsOwnSpeed(page);
  const { width, height } = page.viewportSize();
  for (const control of controls) {
    const box = await surface(page).locator(`[data-pad=${control}]`).boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, `${control} is on the screen`);
  }
  const before = await tick(page);
  await page.waitForTimeout(600);
  assert.equal(await tick(page), before, 'the match waits');
}

// The clock cannot be held at a moment that has passed by the time this browser hears of it.
const holdClock = async page => page.clock.pauseAt(await page.evaluate(() => Date.now()) + SLOWEST_ANSWER_MILLISECONDS);

async function centreOf(page, control, { x, y } = { x: 0, y: 0 }) {
  const box = await surface(page).locator(`[data-pad=${control}]`).boundingBox();
  return { x: box.x + box.width * (0.5 + x * 0.4), y: box.y + box.height * (0.5 + y * 0.4) };
}

/* Two fingers, as the page tells the player: on the run he steers and then presses; standing he points and presses at
   once, because a player who is steered for longer turns round instead. The page's clock is moved on by hand, so the
   fingers are as quick here as on a phone that draws every frame, however slowly this browser draws. */
async function strike(page, { button, stick, runs, held, corner, slide, to }) {
  const client = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  const thumb = { id: 1, ...await centreOf(page, 'stick', stick) }, finger = { id: 2, ...await centreOf(page, button) };
  await holdClock(page);
  await touch('touchStart', thumb);
  await page.clock.runFor(runs ? 400 : 32);
  await touch('touchStart', thumb, finger);
  await page.clock.runFor(held ?? TAP_MILLISECONDS);
  if (held) await assertLetGo(page, button);
  if (corner) assert.equal(await surface(page).locator('.sim-shot-aim').isVisible(), true, 'the ring on the goal shows where he aims');
  if (to) assert.equal(await surface(page).locator(':is(.sim-pass-mark, .sim-pass-arrow):visible').count(), 1, 'the bow, or the arrow when he is out of the picture, shows whom the ball goes to');
  if (slide) await touch('touchMove', thumb, slidFrom(finger, slide));
  await touch('touchEnd', finger);
  await page.clock.runFor(350);
  await touch('touchEnd');
  await page.clock.resume();
  await client.detach();
}

const slidFrom = (finger, { x, y }) => ({ ...finger, x: finger.x + x * SLIDE_PIXELS, y: finger.y + y * SLIDE_PIXELS });

async function assertLetGo(page, button) {
  assert.equal(await surface(page).locator(`[data-pad=${button}].down`).count(), 0, `${button} is up although the finger is on it`);
  assert.equal(await surface(page).locator('[data-pad=meter]').isVisible(), false, 'the bar has closed');
}

// The match as the browser saved it, opened by the same engine here.
// A clock that is still held goes on only once the match is stopped: however slow the browser is, no more is played than was asked for.
async function savedMatch(page) {
  await surface(page).locator('[data-scene-pause]').tap();
  await page.clock.resume();
  await page.locator('#back').tap();
  await page.waitForTimeout(500);
  const save = await page.evaluate(() => localStorage.getItem('onizleme:msv4'));
  return loadGame({ quiet: true, storage: new Map([['msv4', save]]) }).api.M.simulation;
}

async function firstStrike(page) {
  const simulation = await savedMatch(page);
  return simulation.events.filter(event => event.strike && event.teamId === 'user' && event.time > page.openedAt)[0];
}

async function answersWithItsStrike(page, wanted) {
  await openPlayerScene(page, wanted.scene);
  page.openedAt = Number(await surface(page).getAttribute('data-sim-physics-time'));
  await picture(page, `${wanted.scene}-${page.position}`);
  await strike(page, wanted);
  assert.equal(await page.locator('#hint').isVisible(), false);
  const struck = await firstStrike(page);
  assert.equal(struck?.type, wanted.type);
  assert.match(struck.strike.technique, new RegExp(wanted.technique));
  if (wanted.style) assert.equal(struck.style, wanted.style);
  if (wanted.corner) assert.ok(struck.target.y * wanted.corner > NEAR_A_POST_METRES, `aimed ${struck.target.y.toFixed(1)} m from the middle`);
  if (wanted.to) assert.equal(struck.toId, wanted.to);
  if (wanted.held) assert.ok(struck.strike.committedAt - struck.strike.beganAt < BY_ITSELF_SECONDS, 'the ball did not wait for the finger');
  return `${wanted.scene} ${struck.strike.technique}${wanted.held ? ' held' : ''}${wanted.corner ? ` ${struck.target.y.toFixed(1)} m` : ''}`;
}

async function goesBackToItsStart(page) {
  await openPlayerScene(page, 'shot');
  const start = await tick(page);
  await strike(page, STRIKES.find(({ scene }) => scene === 'shot'));
  assert.ok(await tick(page) > start + 5);
  await page.locator('#again').tap();
  await game(page).locator('.sim-scene-full[data-mode=player]').waitFor();
  assert.equal(await tick(page), start);
  await waitsForTheFirstTouch(page);
  await page.locator('#back').tap();
}

/* The thumb goes from one end of the stick to the next, and then off it, seen from near enough to look at his boots.
   Gives the user's player before and after. `swipe`: what another finger does then on a button, and which way it slides. */
async function steers(page, scene, { ways, restMilliseconds = 0, camera = 'close' }) {
  await openPlayerScene(page, scene);
  assert.equal(await surface(page).locator(`[data-scene-camera=${camera}]`).getAttribute('aria-pressed'), 'true');
  await picture(page, `${scene}-${page.position}`);
  const client = await page.context().newCDPSession(page), start = usersManOf(sceneMatch(scene));
  const touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  await holdClock(page);
  for (const [index, { stick, milliseconds, swipe }] of ways.entries()) {
    const thumb = { id: 1, ...await centreOf(page, 'stick', stick) };
    await touch(index ? 'touchMove' : 'touchStart', thumb);
    if (swipe) await swipes(page, touch, { thumb, ...swipe });
    await page.clock.runFor(milliseconds);
  }
  await touch('touchEnd');
  await page.clock.runFor(restMilliseconds);
  await client.detach();
  const simulation = await savedMatch(page);
  return { start, end: simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === start.id), simulation };
}

async function swipes(page, touch, { thumb, button, slide }) {
  const finger = { id: 2, ...await centreOf(page, button) };
  await touch('touchStart', thumb, finger);
  await page.clock.runFor(TAP_MILLISECONDS / 2);
  await touch('touchMove', thumb, slidFrom(finger, slide));
  await page.clock.runFor(TAP_MILLISECONDS / 2);
  await touch('touchEnd', finger);
}

// Who has the ball, or whom it is on its way to.
const usersManOf = simulation => usersCarrier(simulation) ?? simulation.teams.flatMap(({ players }) => players).find(({ id }) => id === simulation.ball.flight.toId);

const sceneMatch = scene => loadGame({ quiet: true, storage: new Map([['msv4', readFileSync(join(folder, `saves/${scene}.json`), 'utf8')]]) }).api.M.simulation;

async function runsAndStops(page) {
  const { start, end } = await steers(page, 'run-stop-turn', { ways: [{ stick: RIGHT, milliseconds: RUN_MILLISECONDS }], restMilliseconds: STOP_MILLISECONDS });
  assert.ok(end.position.x - start.position.x > 2, 'he has run');
  assert.ok(Math.hypot(end.velocity.x, end.velocity.y) < 0.5, 'and stands');
}

// He turns round before he runs, which takes him half of the first second.
async function setsOffTheOtherWay(page) {
  const { start, end, simulation } = await steers(page, 'stop-and-turn-away', { ways: [{ stick: LEFT, milliseconds: TURN_ROUND_MILLISECONDS }] });
  assert.ok(start.position.x - end.position.x > 2, 'he has gone the other way');
  assert.ok(holds(simulation, start), 'with the ball');
}

async function turnsWithTheBall(page) {
  const { start, end, simulation } = await steers(page, 'turn-with-ball', { ways: [{ stick: RIGHT, milliseconds: RUN_MILLISECONDS }, { stick: DOWN, milliseconds: TURN_MILLISECONDS }] });
  assert.ok(end.position.x - start.position.x > 2, 'he has run');
  assert.ok(Math.abs(end.position.y - start.position.y) > 1, `and turned off to the side, ${(end.position.y - start.position.y).toFixed(1)} m`);
  assert.ok(holds(simulation, start), 'with the ball');
}

async function runsWithTheBall(page) {
  await setsOffTheOtherWay(page);
  await turnsWithTheBall(page);
  await runsAndStops(page);
}

// The three scenes of dribbling, played as their cards say.
async function dribbles(page) {
  await turnsSharply(page);
  await beatsHisMan(page);
  await takesThePassAlong(page);
}

async function turnsSharply(page) {
  const { start, end, simulation } = await steers(page, 'sharp-turn', { ways: [{ stick: RIGHT, milliseconds: RUN_ON_MILLISECONDS }, { stick: LEFT, milliseconds: BACK_AGAIN_MILLISECONDS }] });
  assert.ok(end.position.x < start.position.x, 'he has turned right round and run back past where he began');
  assert.ok(holds(simulation, start), 'with the ball');
}

async function beatsHisMan(page) {
  const stepover = { button: 'run', slide: DOWN };
  const { start, simulation } = await steers(page, 'beat-your-man', { ways: [{ stick: RIGHT, milliseconds: AT_HIS_MAN_MILLISECONDS }, { stick: RIGHT, milliseconds: PAST_HIM_MILLISECONDS, swipe: stepover }] });
  const { time } = sceneMatch('beat-your-man'), done = simulation.events.filter(event => event.type === 'skill' && event.time > time && event.kind === 'stepover');
  assert.equal(done.length, 1, 'he has done his stepover');
  assert.ok(holds(simulation, start), 'and is past his man with the ball');
}

async function takesThePassAlong(page) {
  const { start, end, simulation } = await steers(page, 'first-touch', { ways: [{ stick: RIGHT, milliseconds: PASS_AND_RUN_MILLISECONDS }] });
  assert.ok(end.position.x - start.position.x > 2, 'he has run on the way he was shown');
  assert.ok(holds(simulation, start), 'with the ball');
}

// The thumb pushes at the opponent until the ring round the ball is there, and the other one presses the button once, as late after it as people do.
async function winsTheBallCleanly(page) {
  await openPlayerScene(page, 'win-it-clean', DEFENDING);
  await picture(page, `win-it-clean-${page.position}`);
  const { time } = sceneMatch('win-it-clean'), client = await page.context().newCDPSession(page);
  const thumb = { id: 1, ...await centreOf(page, 'stick', AT_HIM) }, touch = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
  const isOpen = async () => await surface(page).locator('.sim-tackle-cue[data-moment=open]').count() > 0;
  await holdClock(page);
  await touch('touchStart', thumb);
  for (let glance = 0; glance < LONGEST_GLANCES && !await isOpen(); glance++) await page.clock.runFor(GLANCE_MILLISECONDS);
  await assertRingIsSeen(page);
  await page.clock.runFor(REACTION_MILLISECONDS);
  await swipes(page, touch, { thumb, button: 'run', slide: AT_REST });
  await page.clock.runFor(TACKLE_MILLISECONDS);
  await touch('touchEnd');
  await page.clock.resume();
  const { ball, events } = await savedMatch(page);
  assert.equal(ball.teamId, 'user', 'he has won it');
  assert.ok(!events.some(event => event.time > time && event.type === 'foul'), 'and cleanly');
}

async function assertRingIsSeen(page) {
  const width = await surface(page).locator('.sim-tackle-cue polygon').evaluate(ring => ring.getBoundingClientRect().width);
  assert.ok(width >= RING_PIXELS.least && width <= RING_PIXELS.most, `the ring is ${width.toFixed(1)} pixels wide`);
  assert.equal(await surface(page).evaluate(() => window.trembles.length), 1, 'the phone has trembled once');
}

// One short press: the button stays lit, and a team-mate goes to the ball and puts his foot in. Where the ball is a moment later is not asked: it may have sprung away.
async function callsTheSecondMan(page) {
  await openPlayerScene(page, 'second-man', DEFENDING);
  await picture(page, `second-man-${page.position}`);
  await holdClock(page);
  await pressesFor(page, 'helper', [TAP_MILLISECONDS]);
  assert.equal(await surface(page).locator('[data-pad=helper]').getAttribute('aria-pressed'), 'true', 'the button is lit');
  await page.clock.runFor(HELP_MILLISECONDS);
  await page.clock.resume();
  const { time } = sceneMatch('second-man'), { teams, events } = await savedMatch(page), { players } = teams.find(({ id }) => id === 'user');
  assert.ok(events.some(event => event.time > time && event.type === 'tackle' && players.some(({ id }) => id === event.fromId)), 'a team-mate has put his foot in');
}

// The button is pressed while his man is still running to the ball.
async function throwsItInAtOnce(page) {
  await openPlayerScene(page, 'quick-throw', ['stick', 'pass']);
  await picture(page, `quick-throw-${page.position}`);
  const { time } = sceneMatch('quick-throw'), { x, y } = await centreOf(page, 'pass');
  await holdClock(page);
  await page.touchscreen.tap(x, y);
  await page.clock.runFor(THROW_MILLISECONDS);
  await page.clock.resume();
  assert.ok((await savedMatch(page)).events.some(event => event.time > time && event.type === 'pass' && event.restartKind === 'throwIn'), 'the ball is in play');
}

// The scenes against the other team's attacker and its keeper, and the throw-in, played as their cards say.
async function winsHisDuels(page) {
  await winsTheBallCleanly(page);
  await callsTheSecondMan(page);
  await throwsItInAtOnce(page);
  await winsTheBallBack(page);
  await drawsTheKeeperOut(page);
}

// One finger on one button, down for each of these times in turn; the clock is held already.
async function pressesFor(page, button, presses) {
  const client = await page.context().newCDPSession(page), finger = { id: 1, ...await centreOf(page, button) };
  await holdClock(page);
  for (const milliseconds of presses) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
    await page.clock.runFor(milliseconds);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.clock.runFor(BETWEEN_PRESSES_MILLISECONDS);
  }
  await client.detach();
}

// The finger stays on the button until he is at his man, and then one short press puts his foot in. With the thumb off he does not get away with it.
async function winsTheBallBack(page) {
  await openPlayerScene(page, 'win-it-back', DEFENDING);
  await picture(page, `win-it-back-${page.position}`);
  const { time } = sceneMatch('win-it-back');
  await holdClock(page);
  await pressesFor(page, 'run', [PRESS_MILLISECONDS, TAP_MILLISECONDS]);
  await page.clock.runFor(TACKLE_MILLISECONDS);
  await page.clock.resume();
  const { teams, events } = await savedMatch(page), { players } = teams.find(({ id }) => id === 'user');
  assert.ok(events.some(event => event.time > time && event.type === 'tackle' && event.result === 'won' && players.some(({ id }) => id === event.fromId)), 'he has won it');
}

async function drawsTheKeeperOut(page) {
  const { start, end, simulation } = await steers(page, 'beat-the-keeper', { camera: 'tv', ways: [{ stick: RIGHT, milliseconds: AT_THE_KEEPER_MILLISECONDS }, { stick: DOWN, milliseconds: ASIDE_MILLISECONDS }] });
  const { position: keeper } = simulation.teams.find(({ id }) => id !== 'user').players.find(({ slot }) => slot === 'GK');
  assert.ok(pitch.length / 2 - Math.abs(keeper.x) > OFF_HIS_LINE_METRES, 'the keeper has come out');
  assert.ok(end.position.y - keeper.y > ASIDE_METRES, `and he is ${(end.position.y - keeper.y).toFixed(1)} m aside of him`);
  assert.ok(holds(simulation, start), 'with the ball');
}

// The opponent beside him, or at his back, stays outside his body.
async function meetsTheOpponent(page, scene, touches) {
  const { start, end, simulation } = await steers(page, scene, touches);
  const opponents = simulation.teams.find(({ id }) => id !== 'user').players;
  const apart = Math.min(...opponents.map(({ position }) => Math.hypot(position.x - end.position.x, position.y - end.position.y)));
  assert.ok(apart > BODIES_APART_METRES, `${scene}: ${apart.toFixed(2)} m apart`);
  return { start, simulation };
}

async function shieldsTheBall(page) {
  const { start, simulation } = await meetsTheOpponent(page, 'shield-the-ball', { ways: [{ stick: LEFT, milliseconds: SHIELD_MILLISECONDS }], restMilliseconds: STOP_MILLISECONDS });
  assert.ok(holds(simulation, start), 'he still has the ball');
}

// One touch of the pitch, where there is no control, and the match goes on for so long.
async function startsOnThePitch(page, milliseconds) {
  await holdClock(page);
  await surface(page).locator('canvas.career3d-scene').tap({ position: { x: 40, y: 60 } });
  await page.clock.runFor(milliseconds);
}

// One touch of the pitch starts it, and nothing else is touched.
async function losesTheBallStandingStill(page) {
  await openPlayerScene(page, 'under-pressure');
  await picture(page, `under-pressure-${page.position}`);
  const scene = sceneMatch('under-pressure'), start = { id: usersCarrier(scene).id, time: scene.time };
  await startsOnThePitch(page, PRESSED_MILLISECONDS);
  await page.clock.resume();
  assert.equal(await page.locator('#hint').isVisible(), false);
  const { events } = await savedMatch(page), taken = events.some(({ type, time, toId, result }) => time > start.time && toId === start.id && (type === 'foul' || type === 'tackle' && result !== 'missed'));
  assert.ok(taken, 'somebody takes the ball off him or fouls him');
}

// The shot is let go as soon as the scene begins, and nothing else is touched: he does not wait for the ball to bounce.
async function strikesTheBouncingBall(page) {
  await openPlayerScene(page, 'bouncing-ball');
  const { time } = sceneMatch('bouncing-ball'), { x, y } = await centreOf(page, 'shoot');
  await holdClock(page);
  await page.touchscreen.tap(x, y);
  await page.clock.runFor(BOUNCE_MILLISECONDS);
  await picture(page, `bouncing-ball-${page.position}`);
  await page.clock.resume();
  const { events } = await savedMatch(page);
  assert.ok(events.some(event => event.time > time && event.type === 'shot' && event.style === 'volley'), 'he strikes it before it is down');
}

// The pass is let go while the ball is still on its way to him: it goes on without a touch.
async function playsItOnFirstTime(page) {
  await openPlayerScene(page, 'one-touch-pass');
  const { time } = sceneMatch('one-touch-pass'), { x, y } = await centreOf(page, 'pass');
  await holdClock(page);
  await page.touchscreen.tap(x, y);
  await page.clock.runFor(BOUNCE_MILLISECONDS);
  await picture(page, `one-touch-pass-${page.position}`);
  await page.clock.resume();
  const [first] = (await savedMatch(page)).events.filter(event => event.time > time && ['pass', 'firstTouch'].includes(event.type));
  assert.equal(first?.type, 'pass', 'he plays it on before he has touched it');
}

async function takesTheLongBall(page) {
  await openPlayerScene(page, 'long-ball');
  const { time } = sceneMatch('long-ball');
  await startsOnThePitch(page, LONG_BALL_MILLISECONDS);
  await picture(page, `long-ball-${page.position}`);
  await page.clock.resume();
  const { events } = await savedMatch(page);
  assert.ok(events.some(event => event.time > time && event.type === 'firstTouch' && event.kind === 'chest'), 'he takes it with his chest');
}

async function openPlayRuns(page) {
  await cardOf(page, 'open-play').tap();
  await game(page).locator('.sim-scene-full[data-mode=manager]').waitFor();
  const start = await tick(page);
  await until(page, async () => await tick(page) > start + 20, 'open play goes on by itself');
  assert.match(await page.locator('#rate').innerText(), /^\d+ kare\/sn · \d+×\d+$/);
  assert.match(await game(page).locator('.preview-badge').innerText(), new RegExp(`${version} · [0-9a-f]{7}`));
  await picture(page, `open-play-${page.position}`);
  await goesAsFastAsItsButton({ tick, holdClock }, page);
  await page.locator('#back').tap();
}

async function careerStarts(page) {
  await cardOf(page, 'career').tap();
  await game(page).locator('.bottomnav').waitFor();
  assert.match(await game(page).locator('.hisarhead').innerText(), /1\. Hafta/);
  await picture(page, `career-${page.position}`);
  await page.locator('#back').tap();
}

async function playsTheBallOnItsWay(page) {
  await playsItOnFirstTime(page);
  await strikesTheBouncingBall(page);
  await takesTheLongBall(page);
}

const seesHisRestarts = showsHisRestarts({ surface, picture, centreOf, holdClock, openPlayerScene, sceneMatch });
const playsInTheAir = playsTheBallInTheAir({ surface, picture, centreOf, holdClock, openPlayerScene, savedMatch, sceneMatch });
const showsItsGoals = scenesOfGoals({ game, surface, cardOf, picture, centreOf, holdClock, openPlayerScene, savedMatch, waitsForTheFirstTouch });
const playsWithoutTheButtons = scenesWithoutButtons({ game, surface, cardOf, picture, centreOf, holdClock, openPlayerScene, savedMatch, sceneMatch, waitsForTheFirstTouch });

async function everySceneStarts(position) {
  const page = await openPage(POSITIONS[position]);
  page.position = position;
  await picture(page, `choice-${position}`);
  for (const plays of [showsItsGoals, seesHisRestarts, playsInTheAir, playsWithoutTheButtons]) await plays(page);
  await winsHisDuels(page);
  await dribbles(page);
  await playsTheBallOnItsWay(page);
  await runsWithTheBall(page);
  await losesTheBallStandingStill(page);
  await meetsTheOpponent(page, 'shoulder-to-shoulder', { ways: [{ stick: RIGHT, milliseconds: SHOULDER_MILLISECONDS }] });
  await shieldsTheBall(page);
  const strikes = [];
  for (const wanted of STRIKES.filter(({ once }) => !once || position === 'upright')) strikes.push(await answersWithItsStrike(page, wanted));
  if (position === 'sideways') await goesBackToItsStart(page);
  await openPlayRuns(page);
  await careerStarts(page);
  assert.deepEqual(page.errors, []);
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
  await page.context().close();
  console.log(`ok   ${position}: every goal from the net to the replay · a celebration he chooses · the ball that ran away · cameras at his restarts · ball in the air · out of pressure · one on one by the computer · from far out · defends by himself · loose ball · clean tackle · second man · quick throw · ball won back · keeper drawn out · sharp turn · past his man · first touch · one-touch pass · bouncing ball · long ball · cross and header · off the other way · under pressure · shoulder to shoulder · shielding · turn with the ball · run, stop · ${strikes.join(' · ')} · open play · career`);
}

try {
  await Promise.all(Object.keys(POSITIONS).map(everySceneStarts));
} finally {
  await browser.close();
  await server.close();
}
