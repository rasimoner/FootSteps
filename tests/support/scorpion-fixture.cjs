const { labFixture, plain } = require('./lab.cjs');
const { loadGame } = require('./game.cjs');

const { api } = loadGame({ skip: ['main.js'], quiet: true });
const template = labFixture({ seed: 1 }).input;

function scorpionFixture(direction, seed, options = {}) {
  const input = scorpionInput(direction, seed, options);
  const sim = api.createSimulation(input);
  sim.automaticPasses = false;
  const player = sim.teams[0].players.at(-1), gk = sim.teams[1].players[0];
  gk.keeper.setSeconds = 1;
  gk.keeper.mode = 'set';
  const option = api.evaluateSimulationShot(sim, player);
  api.releaseSimulationShot(sim, player, { ...option, style: 'chip', target: { x: 52.61 * direction, y: 0, height: .2 }, power: 10 });
  return { api, sim, keeperId: gk.id };
}

function scorpionInput(direction, seed, options) {
  const input = structuredClone(template);
  input.seed = seed;
  input.durationSeconds = 420;
  input.workload = true;
  input.match = false;
  for (const [side, team] of input.teams.entries()) {
    team.direction = side === 0 ? direction : -direction;
    for (const [index, player] of team.players.entries()) player.position = { x: (-25 + side * 4) * direction, y: -28 + index * 5 };
  }
  const shooter = input.teams[0].players.at(-1), keeper = input.teams[1].players[0];
  shooter.position = { x: 40 * direction, y: 0 };
  Object.assign(shooter.attributes, { finishing: 100, technique: 100, composure: 100 });
  keeper.position = { x: 50 * direction, y: 0 };
  keeper.attributes.gk = { reflexes: 90, handling: 90, oneOnOne: 90 };
  if (options.ineligible) keeper.attributes.gk.reflexes = 50;
  input.ball = { position: { ...shooter.position }, teamId: 'home', ownerId: shooter.id };
  return input;
}

function planned(direction) {
  for (let seed = 1; seed <= 200; seed++) {
    const fixture = scorpionFixture(direction, seed);
    if (fixture.sim.events.find(event => event.type === 'shot')?.keeper?.scorpion) return { ...fixture, seed };
  }
  throw new Error('No eligible on-target looping shot selected a scorpion.');
}

function recordScorpionScenario(direction) {
  const { api, sim, keeperId, seed } = planned(direction), frames = [plain(api.captureSimulationFrame(sim))];
  for (let step = 0; step < 40; step++) { api.stepSimulation(sim); frames.push(plain(api.captureSimulationFrame(sim))); }
  return { label: `scorpion-${direction}`, keeperId, seed, frames, events: plain(sim.events) };
}

module.exports = { planned, scorpionFixture, recordScorpionScenario };
