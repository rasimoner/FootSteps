const { defendingSide } = require('./defending-side.cjs');
const { loadGame } = require('./game.cjs');

/* The user's team defends and the player has one of its men in his hand: `hold` keeps his thumb and buttons as given for so many steps.
   `strew` sends everybody but the men named away from where it happens. */
function handInDefence({ slot, ...options }) {
  const scene = defendingSide({ side: 0, api: loadGame({ page: 'derbi.html', quiet: true }).api, ...options }), { api, simulation, by } = scene, match = { simulation, fieldView: '3d', activeTab: 'pitch' };
  let input = {};
  api.setCareerControl(match, true, () => input);
  simulation.automaticPasses = false;
  const session = api.careerControl(match), man = by(slot);
  Object.assign(session, { selectedId: man.id, defending: true });
  const step = next => { input = { touchSteering: true, ...next }; api.careerDriver(match)(); };
  const hold = (next, steps = 1, see = () => {}) => { for (let index = 0; index < steps; index++) { step(next); see(index); } };
  return { ...scene, session, man, hold, inHand: () => scene.team.players.find(({ id }) => id === session.selectedId) };
}

function strew({ team, by, place, at }, staying) {
  const men = staying.map(by);
  for (const [index, player] of team.players.entries()) if (player.slot !== 'GK' && !men.includes(player)) place(player, at(85, -30 + index * 5));
}

// The rival on the ball plays it along the ground to another one of his, standing at the spot given.
function rivalPasses({ api, simulation, carrier, rival, place, at }, { to, spot }) {
  const receiver = place(rival(to), at(...spot));
  api.releaseSimulationPass(simulation, carrier, { toId: receiver.id, target: { ...receiver.position }, lofted: false, errorFactor: 0 });
  return receiver;
}

module.exports = { handInDefence, strew, rivalPasses };
