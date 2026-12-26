const TRICKS = { ground: ['stepover', 'elastico', 'cruyff', 'croqueta', 'roulette', 'dragBack'], air: ['sombrero', 'rainbow', 'juggle'] }, STEPS = 16;

// Every trick once to each side, by a man who can do them all.
function recordTricks({ captureSimulationFrame }) {
  const { skillFixture } = require('../../tests/support/ground-skills.cjs');
  return Object.entries(TRICKS).flatMap(([where, kinds]) => kinds.flatMap(kind => [1, -1].map(direction => recordTrick(skillFixture(direction), { where, kind, capture: simulation => structuredClone(captureSimulationFrame(simulation)) }))));
}

function recordTrick({ api, simulation, owner, defender }, { where, kind, capture }) {
  const begin = where === 'air' ? api.beginSimulationAirSkill : api.beginSimulationGroundSkill, frames = [capture(simulation)];
  if (!begin(simulation, owner, { kind, defenderId: defender.id })) throw new Error(`the ${kind} does not begin`);
  for (let step = 0; step < STEPS; step++) { api.stepSimulation(simulation); frames.push(capture(simulation)); }
  return frames;
}

module.exports = { recordTricks };
