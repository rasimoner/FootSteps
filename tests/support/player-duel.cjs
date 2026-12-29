const { strikeFixture } = require('./strike.cjs');
const { reseed } = require('./standing-duel.cjs');

const STILL = { x: 0, y: 0, strength: 0 };

/* A rival with the ball at his feet in midfield, on his way to the user's goal or standing still, and one man of the user's, whom the player
   has in his hand, so far from him and so far round him: at 0 he stands before him, at 180 degrees behind his back. */
function playerDuel({ degrees = 0, metres = 1.4, speed = 0, beside = 0, seed = 5, index = 5 } = {}) {
  const fixture = strikeFixture({ side: 1, heading: Math.PI, speed, beside }), { api, simulation, carrier } = fixture, angle = carrier.heading + degrees * Math.PI / 180;
  const [team] = simulation.teams, man = team.players[index], position = { x: carrier.position.x + Math.cos(angle) * metres, y: carrier.position.y + Math.sin(angle) * metres };
  Object.assign(man, { position, target: { ...position }, heading: angle + Math.PI });
  reseed(api, simulation, seed);
  simulation.automaticPasses = false;
  const press = (change = {}) => api.stepSimulation(simulation, undefined, { playerId: man.id, derby: true, career: true, defend: true, runner: null, run: false, stick: STILL, ...change });
  return { ...fixture, team, man, rival: carrier, press };
}

/* The player presses a button once and lets his man be after that, until the challenge is over. */
function challenge(duel, action, steps = 8) {
  const { simulation, man, press } = duel, since = simulation.events.length, made = type => simulation.events.slice(since).find(event => event.type === type && event.fromId === man.id);
  press({ action, footOnly: true });
  for (let step = 0; step < steps && !made('tackle'); step++) press();
  return { tackle: made('tackle'), foul: made('foul') };
}

module.exports = { playerDuel, challenge };
