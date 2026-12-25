const { pitch } = require('../../src/data/match-sim.json');
const { releasedStrikes, rememberHeadings } = require('./angles.cjs');
const { createScriptedKeyboard } = require('./scripted-keyboard.cjs');
const { seededRandom } = require('./seeded-random.cjs');

const FRAME_SECONDS = 1 / 60, MATCH_SECONDS = 420, MAXIMUM_STEPS = 4;
const SHOT_RANGE = 30, REQUEST_SECONDS = 1.5, ATTACKING_SHARE = 0.75, CENTRAL_METRES = 9;
const ARROWS = { x: { '1': 'ArrowRight', '-1': 'ArrowLeft' }, y: { '1': 'ArrowDown', '-1': 'ArrowUp' } };

/* One match in Player mode. The script steers with the arrow keys and taps or holds S and D like a person:
   every release is matched with the contact it produced, on the clock the picture shows. */
function playKeyboardMatch(api, { seed, picture = null }) {
  const game = createKeyboardGame(api, { seed, picture }), hands = createScriptedHands(game, seededRandom(seed));
  while (game.simulation.match.phase !== 'ended') {
    if (game.simulation.paused) api.resumeSimulation(game.simulation);
    const request = moveHands(hands);
    if (request) game.requests.push({ ...request, at: pictureTime(game) });
    advanceFrame(api, game);
  }
  return { strikes: game.strikes, statistics: api.readSimulationStatistics(game.simulation) };
}

function createKeyboardGame(api, { seed, picture }) {
  picture?.begin();
  const input = api.createLabScenario({ seed });
  input.teams[0].id = 'user';
  input.ball.teamId = 'user';
  const simulation = api.createSimulation({ ...input, durationSeconds: MATCH_SECONDS, workload: true });
  const match = { simulation, fieldView: '3d', activeTab: 'pitch' };
  const keyboard = createScriptedKeyboard(api, match);
  api.setCareerControl(match, true, keyboard.read);
  return { simulation, match, keyboard, session: api.careerControl(match), playback: api.createSimulationPlayback(simulation), strikes: [], requests: [], picture };
}

function advanceFrame(api, game) {
  game.keyboard.advance(FRAME_SECONDS);
  api.advanceSimulationPlayback(game.playback, game.simulation, { seconds: FRAME_SECONDS, speed: 1, maxSteps: MAXIMUM_STEPS,
    drive: () => stepAndMeasure(api, game) });
}

// The picture runs one step behind the engine: it blends the last two states.
function pictureTime({ simulation, playback }) {
  const previous = playback.previousFrame ?? playback.frame;
  return Math.min(simulation.time, previous.physicsTime + playback.accumulatorSeconds);
}

function stepAndMeasure(api, { simulation, match, session, strikes, requests, picture }) {
  const before = rememberHeadings(simulation), cursor = simulation.events.length, selectedId = session.selectedId;
  api.careerDriver(match)();
  picture?.observe(simulation);
  for (const strike of releasedStrikes(simulation, { cursor, before })) {
    if (strike.teamId !== 'user') continue;
    const request = strike.playerId === selectedId ? takeRequest(requests, strike) : null;
    strikes.push({ ...strike, manual: !!request, ...(picture ? { picture: picture.read(strike) } : {}),
      ...(request ? { releaseSeconds: strike.time - request.at, heldSeconds: request.held } : {}) });
  }
}

function takeRequest(requests, strike) {
  const index = requests.findLastIndex(request => request.type === strike.type && strike.time - request.at < REQUEST_SECONDS);
  return index < 0 ? null : requests.splice(0, index + 1).at(-1);
}

/* A single strike from the state the caller arranged: run for a while, hold the button, let go, wait for the ball. */
function playUntilStrike(api, game, { type, approach, held, direction }) {
  const code = type === 'shot' ? 'KeyD' : 'KeyS', arrows = arrowCodes(direction);
  arrows.forEach(game.keyboard.press);
  playSeconds(api, game, { seconds: approach });
  game.keyboard.press(code);
  playSeconds(api, game, { seconds: held });
  game.keyboard.release(code);
  game.requests.push({ type, held, at: pictureTime(game) });
  playSeconds(api, game, { seconds: REQUEST_SECONDS, until: () => game.strikes.length > 0 });
  return game.strikes[0];
}

function playSeconds(api, game, { seconds, until = () => false }) {
  for (let elapsed = 0; elapsed < seconds && !until(); elapsed += FRAME_SECONDS) advanceFrame(api, game);
}

const arrowCodes = ({ x, y }) => [ARROWS.x[x], ARROWS.y[y]].filter(Boolean);

function createScriptedHands({ keyboard, session }, random) {
  keyboard.press('KeyE');
  return { keyboard, session, random, arrows: [], button: null, clock: 0, steerAt: 0, actAt: 0 };
}

function moveHands(hands) {
  hands.clock += FRAME_SECONDS;
  if (hands.clock >= hands.steerAt) steer(hands);
  if (hands.button) return hands.clock >= hands.button.until ? letGo(hands) : null;
  if (hands.clock >= hands.actAt) pressButton(hands);
  return null;
}

// Mostly towards goal, sometimes anywhere: passes and shots then leave at every angle to the run.
function steer(hands) {
  const { keyboard, session, random } = hands;
  hands.arrows.forEach(keyboard.release);
  const player = selectedPlayer(session), attacking = random() < ATTACKING_SHARE;
  const y = attacking && player && Math.abs(player.position.y) > CENTRAL_METRES ? -Math.sign(player.position.y) : Math.round(random() * 2.4 - 1.2);
  hands.arrows = arrowCodes({ x: attacking ? session.team.direction : Math.round(random() * 2 - 1), y });
  hands.arrows.forEach(keyboard.press);
  hands.steerAt = hands.clock + 0.35 + random() * 1.1;
}

function pressButton(hands) {
  const { keyboard, session, random } = hands, { simulation, team, waiting, defending } = session;
  hands.actAt = hands.clock + 1.1 + random() * 2.2;
  const player = selectedPlayer(session), carrying = player?.id === (simulation.ball.ownerId ?? simulation.ball.carry?.playerId);
  if (defending || !carrying && !waiting) return;
  const shooting = !waiting && team.direction * player.position.x > pitch.length / 2 - SHOT_RANGE;
  hands.button = { code: shooting ? 'KeyD' : 'KeyS', type: shooting ? 'shot' : 'pass', since: hands.clock, until: hands.clock + 0.07 + random() * 0.35 };
  keyboard.press(hands.button.code);
}

function letGo(hands) {
  const { code, since, type } = hands.button;
  hands.button = null;
  hands.keyboard.release(code);
  return { type, held: hands.clock - since };
}

const selectedPlayer = ({ team, selectedId }) => team.players.find(player => player.id === selectedId);

module.exports = { playKeyboardMatch, playUntilStrike, createKeyboardGame, createScriptedHands, moveHands };
