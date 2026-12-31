/* A ball that is just right for a strike with the whole body in the air, and the man for it. `side` is where it comes from. */
const { aerialCareer, put, send } = require('./aerial-career.cjs');

const outfield = team => team.players.filter(({ slot }) => slot !== 'GK');
const KINDS = ['bicycle', 'scissorVolley', 'divingHeader'];

/* What he stands and runs like for each of them, and how the ball comes. `ahead` is towards the goal he plays at. */
const POSES = {
  bicycle: { facing: Math.PI, run: 0, from: { ahead: 9, aside: 8 }, at: { ahead: .2, aside: 0 }, height: 1.6 },
  scissorVolley: { facing: Math.PI / 2, run: 0, from: { ahead: 2, aside: 24 }, at: { ahead: .1, aside: .4 }, height: 1 },
  divingHeader: { facing: 0, run: 4.5, from: { ahead: 5, aside: 22 }, at: { ahead: 5.2, aside: .3 }, height: .85 },
};

function chanceFor(kind, { direction = 1, salt = 73, skill = 92, seconds = 1.1, side = 1, height = 181 } = {}) {
  const match = aerialCareer({ direction, salt }), { user, simulation } = match, [passer, striker] = outfield(user).slice(-2), pose = POSES[kind];
  const heading = angle => Math.atan2(Math.sin(angle), Math.cos(angle) * direction), start = { x: 41 * direction, y: 0 };
  put(striker, start, { heading: heading(pose.facing * (kind === 'scissorVolley' ? side : 1)), velocity: { x: pose.run * direction, y: 0 }, skill, height });
  const place = ({ ahead, aside }) => ({ x: start.x + ahead * direction, y: start.y + aside * side }), from = place(pose.from);
  put(passer, { x: from.x, y: from.y + 1 });
  send(match, { by: passer, from, to: place(pose.at), height: pose.height, seconds });
  simulation.ball.flight.toId = striker.id;
  return { ...match, passer, striker };
}

// The ball is as far on its way, and he as far on his, as they have to be for it.
function untilChance({ api, simulation }, player, kinds) {
  for (let step = 0; step < 15; step++) {
    const chance = api.acrobaticChance(simulation, player, kinds);
    if (chance) return chance;
    Object.assign(simulation.ball, api.predictSimulationBall(simulation.ball, .1));
    player.position = { x: player.position.x + player.velocity.x * .1, y: player.position.y + player.velocity.y * .1 };
  }
  return null;
}

// As the match does it: before anything has moved in a step whose time has begun.
function begin({ api, simulation, striker }, chance) {
  simulation.time += .1;
  api.beginAcrobatic(simulation, striker, chance);
  simulation.time -= .1;
}

module.exports = { KINDS, begin, chanceFor, outfield, untilChance };
