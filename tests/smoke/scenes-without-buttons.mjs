/* The scenes of the preview page in which no button is pressed: one in which the player only watches the computer defend and three in which it attacks, one in which his man defends
   by himself, and one in which the thumb points at a ball that nobody has. `page` is what the page's own test knows how to do with it. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), { usersCarrier } = require('../support/preview-scenes.cjs');
const { clock } = require('../../src/data/match-sim.json'), { normalPlaybackRate, playbackRates } = require('../../src/data/match-duration.json');
const PLAY_OUT_MILLISECONDS = 7500, WINS_IT_MILLISECONDS = 5500, SHOT_MILLISECONDS = 6000, BY_HIMSELF_MILLISECONDS = 5500, LOOSE_BALL_MILLISECONDS = 2500, FAR_OUT_METRES = 20, LEAST_PASSES = 3, SPEED_MILLISECONDS = 3000;
const EMPTY_CORNER = { x: 40, y: 60 };

export function scenesWithoutButtons(preview) {
  return async page => {
    await watchesTheComputerDefend(preview, page);
    await watchesTheComputerAttack(preview, page);
    await letsHisManDefend(preview, page);
    await runsForTheLooseBall(preview, page);
  };
}

async function watchesTheComputerDefend(preview, page) {
  const { teams, events } = await watches(preview, page, { scene: 'presses-the-pass', milliseconds: WINS_IT_MILLISECONDS }), { players } = teams.find(({ id }) => id === 'user');
  const tackles = events.filter(({ type, fromId }) => type === 'tackle' && players.some(({ id }) => id === fromId));
  assert.deepEqual(tackles.map(({ result }) => result), ['won'], 'the first foot put in wins the ball');
}

async function watchesTheComputerAttack(preview, page) {
  const { ball, events } = await watches(preview, page, { scene: 'out-of-pressure', milliseconds: PLAY_OUT_MILLISECONDS });
  assert.ok(ball.teamId === 'user' && events.filter(({ type, teamId }) => type === 'pass' && teamId === 'user').length >= LEAST_PASSES, 'they have played their way out');
  const duel = await watches(preview, page, { scene: 'calm-before-the-keeper', milliseconds: SHOT_MILLISECONDS });
  assert.ok(duel.events.some(({ type }) => type === 'goal'), 'he puts it past the keeper');
  const far = await watches(preview, page, { scene: 'has-a-go-from-far', milliseconds: SHOT_MILLISECONDS });
  assert.ok(far.events.some(({ type, distance }) => type === 'shot' && distance > FAR_OUT_METRES), 'he has a go from far out');
}

// One touch of the pitch starts it, and both teams play by themselves: gives the match so long after.
async function watches({ game, cardOf, waitsForTheFirstTouch, ...preview }, page, { scene, milliseconds }) {
  await cardOf(page, scene).tap();
  await game(page).locator('.sim-scene-full[data-mode=manager]').waitFor();
  await waitsForTheFirstTouch(page, []);
  return touchesThePitch(preview, page, { scene, milliseconds });
}

// The first touch of the pitch is the only one.
async function touchesThePitch({ surface, picture, holdClock, savedMatch, sceneMatch }, page, { scene, milliseconds }) {
  const { time } = sceneMatch(scene);
  await picture(page, `${scene}-${page.position}`);
  await holdClock(page);
  await surface(page).locator('canvas.career3d-scene').tap({ position: EMPTY_CORNER });
  await page.clock.runFor(milliseconds);
  await picture(page, `${scene}-later-${page.position}`);
  await page.clock.resume();
  const { ball, teams, events } = await savedMatch(page);
  return { ball, teams, events: events.filter(event => event.time > time) };
}

async function letsHisManDefend(preview, page) {
  await preview.openPlayerScene(page, 'defends-by-himself', ['stick', 'run']);
  const { teams, events } = await touchesThePitch(preview, page, { scene: 'defends-by-himself', milliseconds: BY_HIMSELF_MILLISECONDS }), { players } = teams.find(({ id }) => id === 'user');
  assert.ok(events.some(({ type, success, fromId }) => type === 'tackle' && success && players.some(({ id }) => id === fromId)), 'he has won it by himself');
}

// The thumb points at the ball as it rolls now, and stays there.
async function runsForTheLooseBall({ openPlayerScene, picture, centreOf, holdClock, savedMatch, sceneMatch }, page) {
  const { ball, teams } = sceneMatch('loose-ball'), way = shortestWay(teams.find(({ id }) => id === 'user').players, ball), metres = Math.hypot(way.x, way.y);
  await openPlayerScene(page, 'loose-ball', ['stick']);
  await picture(page, `loose-ball-${page.position}`);
  const client = await page.context().newCDPSession(page), thumb = { id: 1, ...await centreOf(page, 'stick', { x: way.x / metres, y: way.y / metres }) };
  await holdClock(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] });
  await page.clock.runFor(LOOSE_BALL_MILLISECONDS);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.clock.resume();
  await client.detach();
  assert.ok(usersCarrier(await savedMatch(page)), 'he has the ball');
}

const shortestWay = (players, { position: { x, y } }) => players.map(({ position }) => ({ x: x - position.x, y: y - position.y })).toSorted((left, right) => Math.hypot(left.x, left.y) - Math.hypot(right.x, right.y))[0];

// How long a finger waits or stays down in these scenes is told in seconds of the match: with this button they are seconds of the clock too.
const OWN_SPEED_BUTTON = Object.keys(playbackRates).find(button => playbackRates[button] === normalPlaybackRate);
export const playsAtItsOwnSpeed = page => page.locator(`#speeds [data-speed="${OWN_SPEED_BUTTON}"]`).tap();

// The bar above the game has its three speed buttons as well.
export async function goesAsFastAsItsButton({ tick, holdClock }, page) {
  await holdClock(page);
  for (const [button, rate] of Object.entries(playbackRates)) {
    await page.locator(`#speeds [data-speed="${button}"]`).tap();
    const start = await tick(page);
    await page.clock.runFor(SPEED_MILLISECONDS);
    const seconds = (await tick(page) - start) * clock.stepSeconds, wanted = rate * SPEED_MILLISECONDS / 1000;
    assert.ok(Math.abs(seconds - wanted) <= 2 * clock.stepSeconds, `${button}x: ${seconds.toFixed(1)} s of the match in ${SPEED_MILLISECONDS / 1000} s`);
    assert.equal(await page.locator('#speeds [aria-pressed=true]').getAttribute('data-speed'), button);
  }
  await page.clock.resume();
}
