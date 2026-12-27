import SANTRA_DATA from '../../data/santra.json';
import { pointDistance } from '../sim/geometry.js';
import { simulationBoxDelivery } from '../sim/cross-delivery.js';
import { stepSimulation } from '../sim/simulation-step.js';
import { canStrikeBall, runsAfterOwnTouch } from '../sim/manual-held-strike.js';
import { simulationRuntime } from '../sim/simulation-runtime.js';
import { santraDirection, santraReceiver } from './pass-aim.js';

const settings = SANTRA_DATA.derby;
export function controlDerby(simulation, team = simulation.teams[0]) {
  return { simulation, team, selectedId: simulation.ball.ownerId ?? team.players.at(-1).id,
    manual: true, waiting: null, pending: null, runner: null, plan: 'balanced', defending: false, switchAt: 0, liveShot: null, slideAfter: 0 };
}

export function toggleDerbyMode(game) {
  game.manual = !game.manual;
  game.runner = null;
  game.pending = game.waiting = null;
  game.switchAt = 0;
}

export function derbyInputPhase(game) {
  const restart = game.simulation.ball.restart;
  return restart?.kind === 'throwIn' && restart.teamId === game.team.id ? 'throwIn' : game.waiting;
}

export function derbyCanShoot(game) {
  const phase = derbyInputPhase(game);
  if (!phase || phase === 'penalty') return true;
  return phase === 'freeKick' && !game.simulation.ball.restart.indirect;
}

function chooseDefender(game, change) {
  const sim = game.simulation;
  if (!change && game.defending && sim.time < game.switchAt) return;
  const distance = p => pointDistance(p.position, sim.ball.position);
  const options = game.team.players.filter(p => !p.sentOff && p.slot !== 'GK' && (!change || p.id !== game.selectedId));
  options.sort((a, b) => distance(a) - distance(b));
  if (options.length) game.selectedId = options[0].id;
  game.switchAt = sim.time + settings.switchSeconds;
}

function currentCarrier(ball) {
  return ball.ownerId ?? ball.carry?.playerId;
}

function selectPossessor(game) {
  const { ball, match } = game.simulation;
  const restart = ball.restart ?? match.restart;
  const ours = (ball.restart ? restart.teamId : match.kickoffTeamId) === game.team.id;
  const carrier = currentCarrier(ball);
  if (!game.team.players.some(p => p.id === game.selectedId && !p.sentOff)) chooseDefender(game,true);
  if (restart && ours) game.selectedId = restart.takerId;
  else if (carrier != null && ball.teamId === game.team.id) game.selectedId = carrier;
  if (restart) return !ours;
  // A deflection changes the last touching side before anyone controls the ball.
  return carrier != null ? ball.teamId !== game.team.id : game.defending;
}

function updateSelection(game, input) {
  const previous = game.selectedId;
  const defend = selectPossessor(game);
  chooseDefenderWhenNeeded(game, input, defend);
  game.defending = defend;
  if (defend || !keepPending(game,previous)) game.pending = null;
  if (defend || game.simulation.ball.restart || game.simulation.match.phase !== 'playing') game.runner = null;
  if (game.runner && (game.simulation.time >= game.runner.until || game.simulation.ball.ownerId === game.runner.id)) game.runner = null;
}

function chooseDefenderWhenNeeded(game, input, defend) {
  if (!defend) return;
  const change = input.action === 'switch';
  const steering = game.separateTackles && santraDirection(input).strength > 0;
  if (change || (!steering && input.action !== 'mark')) chooseDefender(game, change);
}

// A save or a deflection need not be a change of possession.
function trackRebound(game) {
  const { ball, match, tick } = game.simulation;
  if (ball.restart || match.phase !== 'playing') {
    game.liveShot = null;
    game.slideAfter = 0;
    return;
  }
  if (ball.shot?.teamId === game.team.id) game.liveShot = ball.shot.eventIndex;
  if (game.liveShot == null || currentCarrier(ball) == null) return;
  if (ball.teamId !== game.team.id) game.slideAfter = tick + settings.reboundGuardTicks;
  game.liveShot = null;
}

export function derbyCanChallenge(game) {
  return game.simulation.tick >= game.slideAfter;
}

function keepPending(game, previous) {
  if (hasStruck(game, previous)) return false;
  const rebound = game.pending?.shotIndex;
  if (rebound == null) return keepPassRequest(game, previous);
  const ball = game.simulation.ball;
  return game.liveShot === rebound || currentCarrier(ball) === game.selectedId;
}

// One that he has met with his shot as it came up to him.
const hasStruck = ({ simulation: { ball: { shot }, tick } }, playerId) => shot?.launchTick === tick && shot.fromId === playerId;

// A pass request must not survive an interception.
function keepPassRequest(game, previous) {
  const index = game.pending?.passIndex;
  if (index == null) return previous === game.selectedId;
  const { ball, events } = game.simulation;
  if (ball.flight?.eventIndex === index) return true;
  const pass = events[index];
  return pass.success && pass.actualToId === ball.ownerId && game.selectedId === ball.ownerId;
}

function bufferAction(game, { aim, ...input }) {
  const sim = game.simulation;
  const request = { ...input, ...(input.action === 'shot' ? aim : null), expires: sim.time + SANTRA_DATA.pass.bufferSeconds };
  if (input.action === 'shot' && sim.ball.flight) request.passIndex = sim.ball.flight.eventIndex;
  else if (input.action === 'shot' && game.liveShot != null) request.shotIndex = game.liveShot;
  return request;
}

// He runs by the stick as it is; `aim` is where the same thumb points on the screen, and that is where he shoots.
function trackShot(request, input) {
  if (request.action !== 'shot' || !santraDirection(input).strength) return;
  const { x, y } = input.aim ?? input;
  Object.assign(request, { x, y });
}

const selectedPlayer = ({ simulation, selectedId }) => simulationRuntime(simulation).byId.get(selectedId);

// The ball is the selected player's to strike now, and neither a skill nor a strike has it already.
export const derbyCanStrike = game => canStrikeBall(game.simulation, selectedPlayer(game));

// His own touch has rolled further than a stride: he still has to reach it, but nobody has taken it off him.
export const derbyRunsAfterTouch = game => runsAfterOwnTouch(game.simulation, selectedPlayer(game));

function queueAction(game, input) {
  const sim = game.simulation;
  if (input.action) game.pending = bufferAction(game,input);
  if (!game.pending || game.pending.expires < sim.time) { game.pending = null; return null; }
  trackShot(game.pending, input);
  if (!derbyCanStrike(game)) return null;
  const request = game.pending;
  game.pending = null;
  return request;
}

export function derbyReceiver(game, request) {
  const { players } = game.team, runner = game.runner;
  if (runner && runner.receiver === game.selectedId && !santraDirection(request).strength) {
    const back = players.find(p => p.id === runner.id && !p.sentOff);
    if (back) return back;
  }
  const preferred = santraReceiver(game, request);
  if (preferred) return preferred;
  const distance = p => pointDistance(p.position,game.simulation.ball.position);
  const options = players.filter(p => p.slot !== 'GK' && !p.sentOff && p.id !== game.selectedId);
  return options.sort((a,b)=>distance(a)-distance(b))[0];
}

function rememberRun(game, control) {
  const sim = game.simulation, flight = sim.ball.flight;
  // The request is read when the button is let go; the ball leaves a wind-up later.
  if (control.action === 'pass') game.passKind = control.request?.kind ?? null;
  if (flight?.launchTick !== sim.tick) return;
  game.runner = game.passKind === 'oneTwo' && flight.teamId === game.team.id ? {
    id:flight.fromId, receiver:flight.toId, until:sim.time + settings.returnSeconds, direction:game.team.direction,
  } : null;
  game.passKind = null;
}

function strikeCommand(game,base,request) {
  if (request.kind === 'cross') return crossCommand(game,base,request);
  const receiver = request.action === 'pass' ? derbyReceiver(game, request) : null;
  return { ...base, action: request.action, request, receiver };
}

// What the leg is being drawn back for: a release that waits for the ball, or else the button still held.
function preparedStrike(game, input) {
  const request = ['pass','shot'].includes(game.pending?.action) ? game.pending : input.preparing;
  if (!request) return null;
  const { action, receiver, crossTarget } = strikeCommand(game,{},request);
  return { action, request, receiver, crossTarget, letGo: !!game.pending };
}

function crossCommand(game,base,request) {
  const delivery = simulationBoxDelivery(game.team,game.selectedId);
  const receiver = game.team.players.find(player=>player.id === delivery.receiverId);
  return { ...base, action:request.action, request, receiver, crossTarget:delivery.target };
}

function command(game, input) {
  const base = { playerId: game.selectedId, stick: santraDirection(input), run: input.run, burst: input.burst, derby: true, career: game.separateTackles, runner: game.runner };
  if (derbyInputPhase(game) === 'throwIn') {
    const playerId = game.simulation.ball.restart.takerId;
    return { ...base, playerId, restart: input.action === 'pass' ? input : null };
  }
  if (game.waiting) return { ...base, restart: { ...input, careerRestart: game.separateTackles } };
  if (game.defending) return defenseCommand(game,base,input);
  if (isManualChallenge(input.action) || input.action === 'mark') return base;
  const request = queueAction(game, input);
  if (request) return strikeCommand(game,base,request);
  const preparing = preparedStrike(game, input);
  return preparing ? { ...base, preparing } : base;
}

const isManualChallenge = action => action === 'slide' || action === 'tackle';

function defenseCommand(game, base, { action, touchSteering, footOnly }) {
  if (isManualChallenge(action) && !derbyCanChallenge(game)) return base;
  if (game.separateTackles && action === 'press') action = 'track';
  if (!game.separateTackles && action === 'mark') action = null;
  return { ...base, defend: true, action, touchSteering, footOnly };
}

export function stepDerby(game, input = {}) {
  if (game.waiting && !input.action) return;
  const sim = game.simulation;
  if (sim.match.phase === 'ended') return;
  const control = game.manual ? command(game, input) : { derby:true };
  stepSimulation(sim, undefined, control);
  game.waiting = control.waiting ?? null;
  rememberRun(game, control);
  trackRebound(game);
  updateSelection(game, input);
  if (sim.ball.restart || sim.match.phase !== 'playing') game.pending = null;
}

// One controller per live simulation. Pointer state is transient and never part of a save.
const sessions = new WeakMap();

export function careerControl(match) {
  const sim = match.simulation;
  if (!sessions.has(sim)) {
    const session = controlDerby(sim,sim.teams.find(team => team.id === 'user'));
    session.manual = false;
    session.separateTackles = true;
    session.selectedId = session.team.players.at(-1).id;
    sessions.set(sim,session);
  }
  return sessions.get(sim);
}

export function setCareerControl(match, manual, read) {
  const session = careerControl(match);
  if (session.manual === manual) return;
  toggleDerbyMode(session);
  clearUncommittedCornerPlan(session);
  session.read = manual ? read : null;
  if (manual) {
    trackRebound(session);
    updateSelection(session,{});
  }
}

function clearUncommittedCornerPlan(session) {
  const restart = session.simulation.ball.restart;
  if (restart?.kind !== 'corner' || restart.teamId !== session.team.id || restart.stage !== 'positioning' || restart.input) return;
  restart.delivery = null;
  restart.targets = null;
}

export function careerDriver(match) {
  const session = sessions.get(match.simulation);
  if (!session?.manual) return;
  if (match.skipExperimental || match.fieldView !== '3d' || match.activeTab !== 'pitch') {
    setCareerControl(match,false);
    return;
  }
  return () => {
    const input = session.read();
    updateSelection(session, { x: input.x, y: input.y });
    stepDerby(session,input);
  };
}
