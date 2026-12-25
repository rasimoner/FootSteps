const { pitch, ball } = require('../../src/data/match-sim.json');
const { playUntilStrike, createKeyboardGame } = require('./player-match.cjs');
const { seededRandom } = require('./seeded-random.cjs');

const SHOT_AREA = { nearest: 8, depth: 16, width: 28 }, PASS_AREA = { length: 50, width: 40 };
const RUN_SPEED = 5, APPROACH_SECONDS = 0.6, HOLD = { shortest: 0.05, range: 0.45 }, SHORT_TAP = 0.12;

/* One strike at a time from a known start: the carrier faces and runs any way, the script holds the button for a
   while and lets go. A match alone gives too few shots, and rarely the awkward angles. */
function drillStrikes(api, { type, count, picture = null }) {
  const strikes = [];
  for (let seed = 1; seed <= count; seed++) {
    const random = seededRandom(seed), game = createKeyboardGame(api, { seed, picture });
    placeCarrier(api, game, { type, random });
    const held = HOLD.shortest + random() * HOLD.range;
    const strike = playUntilStrike(api, game, { type, approach: APPROACH_SECONDS * random(), held, direction: randomArrows(random) });
    if (strike) strikes.push({ ...strike, seed, heldSeconds: held, tap: held <= SHORT_TAP });
  }
  return strikes;
}

function placeCarrier(api, { simulation, match }, { type, random }) {
  const team = simulation.teams.find(candidate => candidate.id === 'user'), carrier = team.players.at(-1);
  const heading = (random() * 2 - 1) * Math.PI, speed = random() * RUN_SPEED;
  simulation.match.phase = 'playing';
  simulation.match.restart = null;
  carrier.position = type === 'shot' ? shotPosition(team, random)
    : { x: (random() - 0.5) * PASS_AREA.length, y: (random() - 0.5) * PASS_AREA.width };
  Object.assign(carrier, { heading, velocity: { x: Math.cos(heading) * speed, y: Math.sin(heading) * speed } });
  clearOpponents(simulation, carrier);
  api.placeSimulationBall(simulation, { teamId: team.id, ownerId: carrier.id,
    position: { x: carrier.position.x + Math.cos(heading) * ball.footOffset, y: carrier.position.y + Math.sin(heading) * ball.footOffset } });
  Object.assign(api.careerControl(match), { selectedId: carrier.id, defending: false, waiting: null });
}

function shotPosition(team, random) {
  return { x: team.direction * (pitch.length / 2 - SHOT_AREA.nearest - random() * SHOT_AREA.depth), y: (random() - 0.5) * SHOT_AREA.width };
}

// The drill is about the strike: nobody tackles, so every release must end in a contact.
function clearOpponents(simulation, carrier) {
  const opponents = simulation.teams.find(team => team.id !== carrier.teamId);
  opponents.players.forEach((player, index) => {
    if (player.slot !== 'GK') player.position = { x: -carrier.position.x * 0.8, y: -30 + index * 5 };
  });
}

function randomArrows(random) {
  const axis = () => Math.round(random() * 2 - 1);
  return { x: axis(), y: axis() };
}

module.exports = { drillStrikes };
