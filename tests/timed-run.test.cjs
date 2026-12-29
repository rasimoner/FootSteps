const test = require('node:test');
const assert = require('node:assert/strict');
const { defendingSide } = require('./support/defending-side.cjs');

const BOTH = [0, 1], name = side => side ? 'the opponent' : 'the user\'s team';

/* A back line 30 m from its goal, a man on the ball in front of it and one up against it. Gives the metres from that goal to where the
   runner wants to be, `seconds` after his team-mate has got the ball. */
function runnerAfter(seconds, { side, looks = 'forward', line = 30 }) {
  const scene = defendingSide({ side: 1 - side, ball: [line + 15, 0] }), { api, simulation, team: defenders, rivals: team, at, metresOf, carrier, rival } = scene;
  for (const player of defenders.players.filter(candidate => candidate.line === 'defence')) scene.place(player, at(line, player.position.y));
  const player = scene.place(rival('CAM') ?? rival('LST'), at(line + 2, 3)), { threshold } = api.attackingOffsideLine(simulation, team);
  carrier.heading = looks === 'forward' ? (team.direction > 0 ? 0 : Math.PI) : (team.direction > 0 ? Math.PI : 0);
  simulation.ball.ownerSinceTick = simulation.tick - Math.round(seconds * 10);
  const target = api.runBehindLine(simulation, { player, team, threshold });
  return target && metresOf(target);
}

for (const side of BOTH) test(`the man up front waits short of the line and then runs behind it (${name(side)})`, () => {
  assert.ok(runnerAfter(0.1, { side }) > 30, 'he waits');
  assert.ok(runnerAfter(1, { side }) < 20, 'he runs');
  assert.ok(runnerAfter(2.2, { side }) > 30, 'he breaks off when no pass has come');
});

test('he does not run for a man who has his back to him, nor when there is no room behind the line', () => {
  assert.equal(runnerAfter(1, { side: 0, looks: 'back' }), null);
  assert.equal(runnerAfter(1, { side: 0, line: 14 }), null);
});
