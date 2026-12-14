import SANTRA_DATA from '../../../data/santra.json';
import { santraDirection, santraReceiver } from '../../match/pass-aim.js';
import SANTRA_DEMO from '../../../data/santra-demo.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { createSimulation } from '../../sim/simulation-state.js';
import { stepSimulation } from '../../sim/simulation-step.js';
import { createLabScenario } from '../lab/scenario.js';

export function santraScenario() { return createLabScenario(SANTRA_DEMO); }

export function createSantraPilot() {
  const { seed, formation, durationSeconds, owner } = SANTRA_DEMO;
  const { teams } = createLabScenario({ seed, formation });
  for (const team of teams) team.players.forEach((player, index) => {
    const [x, y] = SANTRA_DEMO[team.id][index];
    player.position = { x, y };
    if (team === teams[0]) player.number = SANTRA_DEMO.numbers[index];
  });
  const source = teams[0].players.find(p => p.id === owner);
  const position = { ...source.position, x: source.position.x + MATCH_SIM_DATA.ball.footOffset };
  const ball = { teamId: teams[0].id, position, ownerId: owner };
  const simulation = createSimulation({ seed, teams, durationSeconds, ball });
  return { simulation, team: simulation.teams[0], selectedId: owner, pending: null, end: null };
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
  if (sim.time >= SANTRA_DEMO.attackSeconds) session.end ??= 'time';
}
