const test = require('node:test');
const assert = require('node:assert/strict');
const { standingDuel, playOut } = require('./support/standing-duel.cjs');

const TWO_RIVALS = [{ x: 4, y: 0 }, { x: 7, y: 3 }], SEEDS = Array.from({ length: 12 }, (_, index) => (index + 1) * 7919);
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const PRESSED_METRES = 1, STEPS_A_SECOND = 10;

// The same duel with everybody starting a little elsewhere each time, for the dice alone hardly change it.
const played = ({ rivals = [{ x: 4, y: 0 }], ...options }) => SEEDS.map((seed, duel) => playOut(standingDuel({ ...options, rivals: rivals.map((place, index) => slightlyMoved(place, { duel, index })), seed }), 20));
const slightlyMoved = ({ x, y }, { duel, index }) => ({ x: x + ((duel * 5 + index * 3) % 12 - 5.5) / 10, y: y + ((duel * 7 + index * 5) % 12 - 5.5) / 10 });

// How long he keeps the ball once somebody is at him.
const secondsUnderPressure = duels => mean(duels.map(({ track, seconds }) => seconds - track.findIndex(({ pressers }) => pressers.some(({ metres }) => metres < PRESSED_METRES)) / STEPS_A_SECOND));

test('the nearest opponent goes round the man who stands on the ball until he sees it beside him', () => {
  const { track, held } = playOut(standingDuel({ seed: SEEDS[0] }), 20);
  const round = track.filter(({ pressers: [first] }) => first.metres < 1.2).map(({ pressers: [first] }) => Math.abs(first.fromBall)), behind = round.findIndex(angle => angle > 2.4);
  assert.ok(behind >= 0, 'he meets the back of the man first');
  assert.ok(round.slice(behind).some(angle => angle < Math.PI / 2), 'and has the ball in front of him in the end');
  assert.equal(held, false);
});

test('the second opponent comes round the other side', () => {
  const { track } = playOut(standingDuel({ rivals: TWO_RIVALS }), 20), { pressers: [first, second] } = track.at(-1);
  assert.ok(second.metres < 1.5, `he is ${second.metres.toFixed(1)} m away`);
  assert.ok(first.fromBall * second.fromBall < 0 || Math.abs(first.fromBall - second.fromBall) > 1.2, 'they do not stand on one side');
});

test('an idle stick loses the ball or wins a free kick within a few seconds, and hardly ever by a foul', () => {
  const duels = played({ rivals: TWO_RIVALS }), fouls = duels.filter(({ events }) => events.some(({ type }) => type === 'foul'));
  assert.ok(duels.every(({ held }) => !held));
  assert.ok(mean(duels.map(({ seconds }) => seconds)) > 3 && mean(duels.map(({ seconds }) => seconds)) < 6);
  assert.ok(fouls.length <= duels.length / 4, `${fouls.length} fouls in ${duels.length} duels`);
});

test('nobody puts his foot in while the man is between him and the ball', () => {
  for (const { track } of played({ skills: { strength: 90, dribbling: 90 } })) {
    const starts = track.filter(({ pressers: [first] }, index) => first.tackles && !track[index - 1]?.pressers[0].tackles);
    for (const { pressers: [first] } of starts) assert.ok(Math.abs(first.fromBall) < 2, `he pokes from ${first.fromBall.toFixed(2)} radians round the man`);
  }
});

test('a strong man keeps the ball longer, and a good defender has it sooner', () => {
  const seconds = options => mean(played(options).map(duel => duel.seconds));
  assert.ok(seconds({ skills: { strength: 92, dribbling: 88 } }) > seconds({ skills: { strength: 45, dribbling: 50 } }) + 1);
  assert.ok(seconds({ rivals: TWO_RIVALS, skills: { strength: 92, dribbling: 88 } }) > seconds({ rivals: TWO_RIVALS, skills: { strength: 45, dribbling: 50 } }));
  assert.ok(seconds({ rivalSkills: { tackling: 45, positioning: 45 } }) > seconds({ rivalSkills: { tackling: 90, positioning: 90 } }));
});

test('it makes no difference who leads the man on the ball, nor which team he plays for', () => {
  const led = secondsUnderPressure(played({ rivals: TWO_RIVALS }));
  for (const side of [0, 1]) {
    const duels = played({ rivals: TWO_RIVALS, stick: false, side });
    assert.ok(duels.every(({ held }) => !held));
    assert.ok(Math.abs(secondsUnderPressure(duels) - led) < 1);
  }
});

test('whoever has just lost the ball is not the first to press for it', () => {
  const { api, simulation, carrier, pressers: [robbed] } = standingDuel({ rivals: [{ x: 1.2, y: 0 }] });
  simulation.defending.standing = { playerId: carrier.id, sinceTick: simulation.tick - 50 };
  assert.equal(api.pressersOfStanding(simulation, carrier)[0].player, robbed);
  simulation.defending.lastContact = { victimId: robbed.id, contact: 'ball', time: simulation.time };
  assert.ok(!api.pressersOfStanding(simulation, carrier).some(({ player }) => player === robbed));
});

test('who has stumbled past the ball leaves it to the next one until he has found his feet', () => {
  const { api, simulation, carrier, pressers: [first, second] } = standingDuel({ rivals: [{ x: 1.2, y: 0 }, { x: 3, y: 1 }] }), leader = () => api.pressersOfStanding(simulation, carrier)[0].player;
  simulation.defending.standing = { playerId: carrier.id, sinceTick: simulation.tick - 50 };
  assert.equal(leader(), first);
  first.duel.unsteady = { kind: 'lunge', x: 1, y: 0, sinceTick: simulation.tick, untilTick: simulation.tick + 5 };
  assert.equal(leader(), second);
});

test('one who is alone behind the man tries one side and then the other, to have him turn the wrong way', () => {
  const { api, simulation, carrier } = standingDuel({ rivals: [{ x: -1, y: 0 }] }), ways = [];
  simulation.defending.standing = { playerId: carrier.id, sinceTick: simulation.tick - 50 };
  for (let step = 0; step < 40; step++, simulation.tick++) ways.push(api.pressersOfStanding(simulation, carrier)[0].way);
  assert.deepEqual([...new Set(ways)].sort(), [-1, 1]);
  assert.ok(ways.filter((way, index) => index && way !== ways[index - 1]).length <= 5, 'he does not dither');
});

test('a man who only stops to play the ball on is left alone', () => {
  const { api, simulation, carrier } = standingDuel({ rivals: [{ x: 5, y: 0 }] });
  assert.deepEqual([...api.pressersOfStanding(simulation, carrier)], []);
  carrier.velocity = { x: 4, y: 0 };
  simulation.tick += 40;
  assert.deepEqual([...api.pressersOfStanding(simulation, carrier)], []);
  assert.equal(simulation.defending.standing, undefined);
});
