const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadGame } = require('./support/game.cjs');
const { momentsOf } = require('../tools/dribble-report/moments.cjs');
const { touchFrom } = require('../tools/dribble-report/first-touches.cjs');
const { summarizeTouches } = require('../tools/dribble-report/summary.cjs');
const { careerGame, giveBall } = require('./support/career-buttons.cjs');

/* While a pass is on its way the stick shows where the man who gets it goes with it: he takes it along that way and does not stop
   first. How often the ball gets away from him depends on how hard it comes, on who is at him and on what he can do. */
const { api } = loadGame({ quiet: true }), VIEW = path.join(__dirname, '..');
// The report's own measure on matches the numbers were not tuned with.
const UNSEEN_FIXTURES = [410, 411, 412, 413, 414], SOON_SECONDS = 0.7, SLOWEST_TENTH_SECONDS = 1.2, OFF_DEGREES = 35;

const pass = ({ speed = 6, way = 0 } = {}) => ({ position: { x: 0, y: 0 }, velocity: { x: Math.cos(way) * speed, y: Math.sin(way) * speed }, height: 0, verticalVelocity: 0 });

function receiverWith({ skill = 70, opponentMetres = 20 } = {}) {
  const { simulation } = careerGame('touch'), [us, them] = simulation.teams, player = us.players.at(-1);
  player.attributes = { ...player.attributes, firstTouch: skill, technique: skill };
  them.players.forEach((opponent, index) => { opponent.position = { x: player.position.x + (index ? 30 : opponentMetres), y: player.position.y }; });
  return { simulation, player };
}

const riskOf = ({ speed, ...man }) => { const { simulation, player } = receiverWith(man); return api.firstTouchRisk(simulation, player, pass({ speed })); };

test('a hard pass, an opponent at him and a poor touch each make it more likely that the ball gets away', () => {
  assert.ok(riskOf({ speed: 14 }) > 1.4 * riskOf({ speed: 5 }), 'a hard pass');
  assert.ok(riskOf({ opponentMetres: 1 }) > 1.7 * riskOf({ opponentMetres: 4 }), 'an opponent at him');
  assert.ok(riskOf({ skill: 50 }) > 2.5 * riskOf({ skill: 85 }), 'a poor touch');
  assert.ok(riskOf({ skill: 85 }) < 0.04, 'who is good and free has it nearly always');
  assert.ok(riskOf({ skill: 45, speed: 14, opponentMetres: 1 }) > 0.2, 'everything at once is hard');
});

test('a ball that gets away from him goes roughly the way he was shown, and otherwise on the way it came', () => {
  const { simulation } = receiverWith(), wayOf = shown => { const { x, y } = api.strayTouch(simulation, pass(), shown); return Math.atan2(y, x); };
  for (let count = 0; count < 20; count++) {
    assert.ok(Math.abs(wayOf(2) - 2) < 0.7, `shown 2 rad, gone ${wayOf(2).toFixed(2)}`);
    assert.ok(Math.abs(wayOf(null)) < 1.2, 'on the way it came');
  }
});

test('the stick is asked for the men of his own team alone, and only when it is held', () => {
  const game = careerGame('touch'), carrier = giveBall(game, { speed: 0, x: 0 }), { simulation } = game, mate = simulation.teams[0].players.at(-2), rival = simulation.teams[1].players.at(-1);
  const held = { playerId: carrier.id, stick: { x: 0, y: 1, strength: 1 } }, atRest = { playerId: carrier.id, stick: { x: 0, y: 0, strength: 0 } };
  assert.equal(api.shownWay(simulation, mate, held), Math.PI / 2);
  for (const [player, control] of [[mate, atRest], [rival, held], [mate, undefined]]) assert.equal(api.shownWay(simulation, player, control), null);
});

test('in matches he takes the pass along the way the stick shows, without stopping first', () => {
  const touches = UNSEEN_FIXTURES.flatMap(fixture => momentsOf({ fixture, view: VIEW }).coming.flatMap(moment => touchFrom({ api }, moment)));
  const { 'off within s': soon, 'slowest tenth': slowest, 'ball off the way deg': off } = summarizeTouches(touches.filter(({ isLost }) => !isLost));
  assert.ok(touches.length > 60, `${touches.length} passes`);
  assert.ok(soon <= SOON_SECONDS && slowest <= SLOWEST_TENTH_SECONDS, `he is off after ${soon} s, the slowest tenth after ${slowest} s`);
  assert.ok(off <= OFF_DEGREES, `the ball goes ${off} degrees off that way`);
});
