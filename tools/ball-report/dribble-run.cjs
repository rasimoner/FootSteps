const STEP_SECONDS = 0.1, MATCH_SECONDS = 420, FOOT_METRES = 0.35, EDGE_METRES = { x: 44, y: 26 }, RUNNING_SECONDS = 1.2, STOPPING_SECONDS = 2.2;

/* One man with the ball and nobody near him: `stick(time, position)` steers him, { x, y } or null for a stick at rest, with
   `run` while the sprint button is down. */
function recordDribble(api, { seconds, stick }) {
  const simulation = lonelyCarrier(api), carrier = simulation.teams[0].players.at(-1), frames = [structuredClone(api.captureSimulationFrame(simulation))];
  const others = simulation.teams.flatMap(({ players }) => players).filter(player => player !== carrier).map(player => ({ player, position: { ...player.position } }));
  for (let step = 0; step < Math.round(seconds / STEP_SECONDS); step++) {
    const { x, y, run = false } = stick(simulation.time, carrier.position) ?? { x: 0, y: 0 };
    api.stepSimulation(simulation, undefined, { playerId: carrier.id, stick: { x, y, strength: Math.hypot(x, y) }, run, derby: true, career: true, runner: null });
    for (const { player, position } of others) Object.assign(player, { position: { ...position }, velocity: { x: 0, y: 0 } });
    frames.push(structuredClone(api.captureSimulationFrame(simulation)));
  }
  return frames;
}

/* A loose ball that rolls past him, `aside` metres from where he is after `meets` seconds: he runs at `run`, along the pitch, and takes it. */
function recordCrossingBall(api, { run, pace, angle, aside, meets = 0.4, seconds = 1.2 }) {
  const simulation = lonelyCarrier(api), taker = simulation.teams[0].players.at(-1), frames = [], stick = { x: Math.sign(run), y: 0, strength: 1 };
  const way = { x: Math.cos(angle), y: Math.sin(angle) }, meeting = { x: taker.position.x + run * meets - way.y * aside, y: taker.position.y + way.x * aside };
  Object.assign(taker, { heading: run < 0 ? Math.PI : 0, velocity: { x: run, y: 0 } });
  api.placeSimulationBall(simulation, { teamId: 'user', ownerId: null, position: { x: meeting.x - way.x * pace * meets, y: meeting.y - way.y * pace * meets } });
  Object.assign(simulation.ball, { velocity: { x: way.x * pace, y: way.y * pace }, lastTouchId: null });
  for (let step = 0; step <= Math.round(seconds / STEP_SECONDS); step++) {
    frames.push(structuredClone(api.captureSimulationFrame(simulation)));
    api.stepSimulation(simulation, undefined, { playerId: taker.id, stick, run: false, derby: true, career: true, runner: null });
  }
  return frames;
}

function lonelyCarrier(api) {
  const scenario = api.createLabScenario({ seed: 3 });
  scenario.teams[0].id = 'user';
  scenario.ball.teamId = 'user';
  const simulation = api.createSimulation({ ...scenario, durationSeconds: MATCH_SECONDS, workload: true });
  for (const [side, team] of simulation.teams.entries()) for (const [index, player] of team.players.entries()) {
    const position = { x: (side ? 1 : -1) * 50, y: -28 + index * 5 };
    Object.assign(player, { position, velocity: { x: 0, y: 0 }, target: { ...position } });
  }
  const carrier = simulation.teams[0].players.at(-1), position = { x: -20, y: 0 };
  Object.assign(carrier, { position, heading: 0, velocity: { x: 0, y: 0 }, target: { ...position } });
  api.placeSimulationBall(simulation, { teamId: 'user', ownerId: carrier.id, position: { x: position.x + FOOT_METRES, y: 0 } });
  return simulation;
}

/* The two runs a thumb makes most: a new direction every little while, and up and down the pitch in one line. */
function turningStick(random) {
  let until = 0, direction = null;
  return (time, position) => {
    if (time < until) return direction;
    until = time + 0.4 + random() * 0.9;
    const angle = random() * 2 * Math.PI, strength = random() < 0.12 ? 0 : 0.5 + random() * 0.5;
    direction = { x: Math.cos(angle) * strength, y: Math.sin(angle) * strength };
    if (Math.abs(position.x) > EDGE_METRES.x) direction.x = -Math.sign(position.x) * Math.abs(direction.x);
    if (Math.abs(position.y) > EDGE_METRES.y) direction.y = -Math.sign(position.y) * Math.abs(direction.y);
    return direction;
  };
}

function straightStick({ strength = 1, run = false } = {}) {
  let way = 1;
  return (_, position) => {
    if (position.x * way > EDGE_METRES.x) way = -way;
    return { x: way * strength, y: 0, run };
  };
}

// Off and to a stand again and again, each time the other way.
function stoppingStick() {
  return time => {
    const turn = Math.floor(time / STOPPING_SECONDS), runs = time % STOPPING_SECONDS < RUNNING_SECONDS;
    return runs ? { x: turn % 2 ? -1 : 1, y: 0 } : null;
  };
}

// One leg after the other: { seconds, x, y, run }, nothing for a stick at rest.
function plannedStick(legs) {
  let begins = 0;
  const plan = legs.map(leg => { const from = begins; begins += leg.seconds; return { ...leg, from }; });
  return time => { const { x = 0, y = 0, run } = plan.findLast(({ from }) => time >= from - Number.EPSILON); return { x, y, run }; };
}

module.exports = { recordDribble, recordCrossingBall, turningStick, straightStick, stoppingStick, plannedStick };
