const { defendingSide } = require('./defending-side.cjs');
const { loadGame } = require('./game.cjs');

const LONGEST_STEPS = 120, CLEARED_METRES = 12, BEHIND_METRES = 14;

/* A dead ball of the user's team, `metres` from the goal it attacks and `y` across. `taker` says who stands how far from the ball, `rivals` where
   opponents stand, given like the place of the ball. Nobody else is near. */
function deadBall({ kind, ball: [metres, y], taker = { slot: 'CM', metres: 3 }, rivals = [], indirect = false }) {
  const scene = defendingSide({ side: 1, ball: [metres, y], api: loadGame({ page: 'derbi.html', quiet: true }).api }), { api, simulation, at, place, rival: mate } = scene;
  const position = at(metres, y), man = mate(taker.slot) ?? scene.carrier, [own, others] = simulation.teams, outfield = ({ players }) => players.filter(player => player !== man && player.slot !== 'GK');
  simulation.automaticPasses = false;
  place(man, at(metres, y - Math.sign(y || 1) * taker.metres));
  for (const player of [...outfield(own), ...outfield(others)]) if (api.pointDistance(player.position, position) < CLEARED_METRES) place(player, at(metres + BEHIND_METRES, player.position.y));
  for (const [index, spot] of rivals.entries()) place(outfield(others)[index], at(...spot));
  api.beginSimulationRestart(simulation, { kind, teamId: own.id, position, indirect, taker: man });
  return { ...scene, own, mate, restart: simulation.ball.restart };
}

/* The hand of the player at that dead ball, a step at a time; with `manual` off the computer takes it. */
function handAtRestart({ manual = true, ...options }) {
  const scene = deadBall(options), { api, simulation } = scene, match = { simulation, fieldView: '3d', activeTab: 'pitch' }, since = simulation.time;
  let input = {};
  if (manual) api.setCareerControl(match, true, () => input);
  function step(next = {}) {
    input = next;
    if (manual) api.careerDriver(match)(); else api.stepSimulation(simulation);
  }
  function until(isReached, next = () => ({})) { for (let index = 0; index < LONGEST_STEPS && !isReached(); index++) step(next(index)); return simulation.time - since; }
  return { ...scene, session: manual && api.careerControl(match), step, until, inPlay: () => !simulation.ball.restart };
}

module.exports = { handAtRestart };
