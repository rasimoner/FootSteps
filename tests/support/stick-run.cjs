const { strikeFixture, manualControl } = require('./strike.cjs');
const { filmPlayer, captureFrame } = require('./strike-film.cjs');
const { readLegs } = require('./support-foot.cjs');

const STEP_SECONDS = 0.1;

/* A man without the ball goes where the stick says, one stretch after the other: { seconds, x, y }, nothing for a stick
   at rest, and `placedAt` for a stretch he is taken to somewhere else for. Every picture has his boots, how fast he goes and how he leans; `starts` is when each stretch begins. */
async function filmStickRun(plan) {
  const fixture = strikeFixture({ position: { x: -20, y: 0 } }), { api, simulation, team, carrier } = fixture;
  giveBallToAnother(fixture, team.players.find(player => player.slot !== 'GK' && player.id !== carrier.id));
  const frames = [captureFrame(simulation)], starts = [];
  for (const { seconds, x = 0, y = 0, placedAt } of plan) {
    Object.assign(carrier.position, placedAt);
    starts.push(simulation.time);
    const input = manualControl(fixture, { stick: { x, y, strength: Math.hypot(x, y) } });
    for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) { api.stepSimulation(simulation, undefined, input); frames.push(captureFrame(simulation)); }
  }
  const legs = await readLegs(), { pictures } = await filmPlayer(frames, { playerId: carrier.id, ...legs, measure: actor => ({ ...legs.measure(actor), ...readBody(actor) }) });
  return { pictures, starts };
}

function giveBallToAnother({ api, simulation, team }, other) {
  other.position = { x: -45, y: 30 };
  other.target = { ...other.position };
  api.placeSimulationBall(simulation, { teamId: team.id, ownerId: other.id, position: { x: -44.6, y: 30 } });
}

function readBody(actor) {
  const placeOf = bone => actor.bones[bone].getWorldPosition(actor.pos.clone()), hips = placeOf('Hips'), head = placeOf('Head');
  return { speed: actor.vel.length(), lean: { x: head.x - hips.x, z: head.z - hips.z }, sideways: { x: Math.cos(actor.heading), z: -Math.sin(actor.heading) } };
}

module.exports = { filmStickRun };
