/* The scenes of the preview page that are about the ball in the air: what the page tells the player to do is what works in them. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./support/game.cjs');
const { servesCorner, tapsForHighBall } = require('./support/preview-scenes.cjs');

const SAVES = path.join(__dirname, '../tools/preview/page/saves'), NEVER = Infinity;
const opened = scene => loadGame({ quiet: true, storage: new Map([['msv4', fs.readFileSync(path.join(SAVES, `${scene}.json`), 'utf8')]]) }).api;
const isUsers = ({ teamId }) => teamId === 'user';
const struck = events => events.filter(({ type }) => type === 'aerialContact').find(isUsers);

for (const scene of ['corner-header', 'corner-header-far']) test(`${scene}: the corner goes where the thumb shows, and a timely tap heads it at goal`, () => {
  const api = opened(scene);
  assert.equal(servesCorner(api, { x: 0, y: 0 })?.cross, true);
  const { kind, result } = struck(tapsForHighBall(api, { tapAt: 1.7, seconds: 3 }));
  assert.deepEqual([kind, result], ['header', 'shot']);
});

test('two quick taps make it a bicycle kick, however soon they come, and one a header', () => {
  for (const tapAt of [0, 0.8, 1.3]) assert.equal(struck(tapsForHighBall(opened('bicycle-kick'), { tapAt, count: 2, seconds: 3 }))?.kind, 'bicycle', `tapped after ${tapAt} s`);
  assert.equal(struck(tapsForHighBall(opened('bicycle-kick'), { tapAt: 1.3, seconds: 3 }))?.kind, 'header');
});

test('one tap as the ball comes down to his waist is a volley', () => {
  for (const tapAt of [0.9, 1.2, 1.5]) assert.equal(struck(tapsForHighBall(opened('first-time-volley'), { tapAt, seconds: 3 }))?.kind, 'volley', `tapped after ${tapAt} s`);
});

test('their cross is cleared where the thumb shows, and without a press as well', () => {
  const clearedTo = (y, tapAt = 1) => {
    const api = opened('clears-the-cross'), { direction } = api.M.simulation.teams.find(({ id }) => id === 'user');
    return tapsForHighBall(api, { action: 'clear', stick: { x: direction, y }, tapAt, seconds: 3 }).find(event => event.type === 'clearance' && isUsers(event))?.toPos.y;
  };
  const [up, down, unasked] = [clearedTo(-0.8), clearedTo(0.8), clearedTo(0, NEVER)];
  assert.ok(up < down, `${up} and ${down}`);
  assert.notEqual(unasked, undefined);
});

test('a timely tap wins him the ball against the taller defender who goes up with him; with none or one too soon the defender has it', () => {
  const headed = tapAt => tapsForHighBall(opened('duel-in-the-air'), { tapAt, seconds: 3 }).find(({ type }) => type === 'aerialContact');
  for (const tapAt of [1.3, 1.4, 1.5]) assert.deepEqual([isUsers(headed(tapAt)), headed(tapAt).result], [true, 'shot'], `tapped after ${tapAt} s`);
  for (const tapAt of [NEVER, 1]) assert.equal(headed(tapAt)?.teamId, 'opponent', `tapped after ${tapAt} s`);
});
