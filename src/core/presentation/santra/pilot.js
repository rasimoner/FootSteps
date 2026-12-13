import SANTRA_DATA from '../../../data/santra.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { createSimulation } from '../../sim/simulation-state.js';
import { stepSimulation } from '../../sim/simulation-step.js';
import { createLabScenario } from '../lab/scenario.js';

export function createSantraPilot() {
  const { seed, formation, durationSeconds, owner } = SANTRA_DATA;
  const { teams } = createLabScenario({ seed, formation });
  for (const team of teams) team.players.forEach((player, index) => {
    const [x, y] = SANTRA_DATA[team.id][index];
    player.position = { x, y };
    if (team === teams[0]) player.number = SANTRA_DATA.numbers[index];
  });
  const source = teams[0].players.find(p => p.id === owner);
  const position = { ...source.position, x: source.position.x + MATCH_SIM_DATA.ball.footOffset };
  const ball = { teamId: teams[0].id, position, ownerId: owner };
  const simulation = createSimulation({ seed, teams, durationSeconds, ball });
  return { simulation, team: simulation.teams[0], selectedId: owner, pending: null, end: null };
}

export function santraDirection(input) {
  const x = input.x ?? 0, y = input.y ?? 0;
  const length = Math.hypot(x, y);
  if (length <= SANTRA_DATA.stick.deadZone) return { x: 0, y: 0, strength: 0 };
  return { x: x / length, y: y / length, strength: Math.min(1, length) };
}

export function santraReceiver(session, input) {
  const player = session.team.players.find(p => p.id === session.selectedId);
  const aim = santraDirection(input), settings = SANTRA_DATA.pass;
  let best = -Infinity, choice = null;
  for (const mate of session.team.players) {
    if (mate === player || mate.sentOff || mate.slot === 'GK') continue;
    const dx = mate.position.x - player.position.x, dy = mate.position.y - player.position.y;
    const d = Math.hypot(dx, dy);
    if (d > settings.range || d < settings.minimum) continue;
    const priority = aim.strength ? settings.directionWeight * (dx * aim.x + dy * aim.y) / d
      : dx * session.team.direction * settings.progressWeight - Math.abs(dy) * settings.sideWeight;
    const score = priority - settings.distanceWeight * Math.abs(d - settings.ideal);
    if (score > best) { choice = mate; best = score; }
  }
  return choice;
}

function collectControl(session, input) {
  const { simulation, selectedId } = session, { ball } = simulation;
  if ((ball.ownerId ?? ball.carry?.playerId) !== selectedId) return null;
  if (input.pass) requestSantraPass(session, input);
  if (session.pending && session.pending.expires < simulation.time) session.pending = null;
  const receiver = session.pending && session.team.players.find(p => p.id === session.pending.id);
  if (ball.ownerId === selectedId && receiver) session.pending = null;
  return { playerId: selectedId, stick: santraDirection(input), receiver };
}

function requestSantraPass(session, input) {
  if (session.pending) return;
  const mate = santraReceiver(session, input);
  if (mate) session.pending = { id: mate.id, expires: session.simulation.time + SANTRA_DATA.pass.bufferSeconds };
}

export function stepSantraPilot(session, input = {}) {
  if (session.end) return;
  const sim = session.simulation;
  stepSimulation(sim, undefined, collectControl(session, input));
  const owner = sim.ball.ownerId;
  if (owner != null && owner !== session.selectedId) {
    session.pending = null;
    if (session.team.players.some(p => p.id === owner)) session.selectedId = owner;
    else session.end = 'lost';
  }
  if (sim.ball.restart || sim.referee.stoppage) session.end = 'stopped';
  if (sim.time >= SANTRA_DATA.attackSeconds) session.end ??= 'time';
}
