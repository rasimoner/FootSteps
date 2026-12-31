import SANTRA_DATA from '../../data/santra.json';
import PASS_DATA from '../../data/player-passes.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { stepSimulation } from '../sim/simulation-step.js';
import { canStrikeBall, runsAfterOwnTouch } from '../sim/manual-held-strike.js';
import { watchOpening } from '../sim/foot-timing.js';
import { simulationRuntime } from '../sim/simulation-runtime.js';
import { chooseDefender, followTheirPass, secondManOf, stickOfDefender } from './defender-selection.js';
import { santraDirection } from './pass-aim.js';
import { choosePass, outlookOf } from './pass-receiver.js';
import { throwOutlook, throwReceiver } from './throw-receiver.js';

const settings = SANTRA_DATA.derby;
export function controlDerby(simulation, team = simulation.teams[0]) {
  return { simulation, team, selectedId: simulation.ball.ownerId ?? team.players.at(-1).id,
    manual: true, waiting: null, othersMove: false, pending: null, runner: null, plan: 'balanced', meantPass: null, defending: false, switchAt: 0, liveShot: null, slideAfter: 0,
    choseAt: -Infinity, followed: null, handOver: null, callsHelp: false, helperId: null, helpedAgainst: null, looksAway: false };
}

export function toggleDerbyMode(game) {
  game.manual = !game.manual;
  forgetCommands(game);
}

function forgetCommands(game) {
  game.runner = null;
  game.pending = game.waiting = null;
  game.callsHelp = false;
  game.switchAt = 0;
}

// In a career match his own dead ball is his to play from the moment it is given: what he presses early counts too.
export function derbyInputPhase(game) {
  const { restart } = game.simulation.ball;
  return restart?.teamId === game.team.id && (game.separateTackles || restart.kind === 'throwIn') ? restart.kind : game.waiting;
}

export function derbyCanShoot(game) {
  const phase = derbyInputPhase(game);
  if (!phase || phase === 'penalty') return true;
  return phase === 'freeKick' && !game.simulation.ball.restart.indirect;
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
  if (!defend) game.handOver = null;
  if (!defend || isStopped(game.simulation)) endCall(game);
  if (defend || !keepPending(game,previous)) game.pending = null;
  if (defend || isStopped(game.simulation) || hasRunEnough(game)) game.runner = null;
}

const hasRunEnough = ({ runner, simulation: { time, ball } }) => !!runner && (time >= runner.until || ball.ownerId === runner.id);

const isStopped = ({ ball, match }) => !!ball.restart || match.phase !== 'playing';
const endCall = game => Object.assign(game, { callsHelp: false, helperId: null });

function chooseDefenderWhenNeeded(game, input, defend) {
  if (!defend) return;
  const change = input.action === 'switch';
  const steering = game.separateTackles && santraDirection(input).strength > 0;
  if (change || (!steering && !game.callsHelp)) chooseDefender(game, change);
  if (game.separateTackles) followTheirPass(game, input);
}

// A save or a deflection need not be a change of possession.
function trackRebound(game) {
  const { ball, tick } = game.simulation;
  if (isStopped(game.simulation)) {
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
  if (ball.flight) return ball.flight.eventIndex === index;
  const pass = events[index];
  return pass.success && pass.actualToId === ball.ownerId && game.selectedId === ball.ownerId || outlastsBadTouch(game, pass);
}

// The man who was to play it on may need a second touch to have the ball: he still passes it then, if nobody else has got to it.
function outlastsBadTouch({ simulation: { ball, time }, team, pending }, pass) {
  const holder = currentCarrier(ball);
  if (pending.action !== 'pass' || ball.lastTouchTeamId !== team.id || holder != null && holder !== pass.toId) return false;
  pending.expires = Math.min(pending.expires, time + SANTRA_DATA.pass.bufferSeconds);
  return true;
}

// `aim` is where the thumb points on the screen when he shoots, `passAim` when he passes.
function bufferAction(game, { aim, passAim, ...input }) {
  const sim = game.simulation;
  const request = { ...input, ...(input.action === 'shot' ? aim : input.action === 'pass' ? passAim : null), expires: sim.time + SANTRA_DATA.pass.bufferSeconds };
  if (input.action === 'shot' && sim.ball.flight) request.passIndex = sim.ball.flight.eventIndex;
  else if (input.action === 'shot' && game.liveShot != null) request.shotIndex = game.liveShot;
  // He plays it on as it comes, however long it is on its way.
  if (input.action === 'pass' && comingMan(game)) Object.assign(request, { passIndex: sim.ball.flight.eventIndex, expires: Infinity });
  return request;
}

// Whom a pass is on its way to. A button pressed twice in a hurry is still about the pass before.
function comingMan({ simulation, team }) {
  const { ball: { flight }, tick } = simulation;
  if (flight?.teamId !== team.id || (tick - flight.launchTick) * MATCH_SIM_DATA.clock.stepSeconds < PASS_DATA.oneTouch.impatientSeconds) return null;
  return simulationRuntime(simulation).byId.get(flight.toId) ?? null;
}

// He runs by the stick as it is; `aim` is where the same thumb points on the screen, and that is where he shoots and passes.
function trackThumb(request, input) {
  if (!santraDirection(input).strength) return;
  if (request.action === 'shot') Object.assign(request, { x: input.aim?.x ?? input.x, y: input.aim?.y ?? input.y });
  else if (request.action === 'pass' && request.passIndex != null) Object.assign(request, { x: input.x, y: input.y }, input.passAim);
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
  trackThumb(game.pending, input);
  if (!derbyCanStrike(game)) return null;
  const request = game.pending;
  game.pending = null;
  return request;
}

export const derbyReceiver = (game, request) => passOf(game, request).receiver;

// Whom he passes to, and as what: the match knows a cross from any other high ball.
function passOf(game, request) {
  const { players } = game.team, runner = game.runner;
  if (runner && runner.receiver === game.selectedId && !santraDirection(request).strength) {
    const back = players.find(p => p.id === runner.id && !p.sentOff);
    if (back) return { request, receiver: back };
  }
  const passer = strikerOf(game, request);
  return choosePass(game.simulation, { passer, mates: players, from: passer.position }, request);
}

// The ball is not his yet when he asks for it to be played on.
const strikerOf = (game, { passIndex }) => passIndex != null && game.simulation.ball.flight?.eventIndex === passIndex ? comingMan(game) ?? selectedPlayer(game) : selectedPlayer(game);

function rememberRun(game, control) {
  const sim = game.simulation, flight = sim.ball.flight, letGo = control.preparing?.letGo ? control.preparing : control;
  // The request is read when the button is let go; the ball leaves a wind-up later.
  if (letGo.action === 'pass') game.passKind = letGo.request?.kind ?? null;
  if (flight?.launchTick !== sim.tick) return;
  game.runner = game.passKind === 'oneTwo' && flight.teamId === game.team.id ? {
    id:flight.fromId, receiver:flight.toId, until:sim.time + settings.returnSeconds, direction:game.team.direction,
  } : null;
  game.passKind = null;
}

function strikeCommand(game,base,request) {
  if (request.action !== 'pass') return { ...base, action: request.action, request, receiver: null };
  const { plan, ...pass } = passOf(game, request), { receiver } = pass;
  game.meantPass = receiver && { receiverId: receiver.id, clearMetres: plan?.clearMetres ?? null, outlook: outlookOf(game.simulation, strikerOf(game, request), { receiver, plan }) };
  return { ...base, action: 'pass', ...pass };
}

// What the leg is being drawn back for: a release that waits for the ball, or else the button still held.
function preparedStrike(game, input) {
  const request = ['pass','shot'].includes(game.pending?.action) ? game.pending : input.preparing;
  if (!request) return null;
  return { ...strikeCommand(game,{},request), strikerId: strikerOf(game,request).id, letGo: !!game.pending };
}

function command(game, input) {
  const base = { playerId: game.selectedId, stick: santraDirection(input), run: input.run, burst: input.burst, derby: true, career: game.separateTackles, runner: game.runner };
  const phase = derbyInputPhase(game);
  if (phase) return { ...base, ...restartCommand(game, input, phase) };
  if (game.defending) return defenseCommand(game,{ ...base, ...stickOfDefender(game, input), helperId: secondManOf(game) },input);
  if (isManualChallenge(input.action)) return base;
  const request = queueAction(game, input);
  if (request) return strikeCommand(game,base,request);
  const preparing = preparedStrike(game, input);
  return preparing ? { ...base, preparing } : base;
}

function restartCommand(game, input, phase) {
  const isPlayed = phase === 'throwIn' ? input.action === 'pass' : input.action === 'pass' || input.action === 'shot';
  const restart = isPlayed ? { ...input, careerRestart: game.separateTackles } : null;
  if (phase !== 'throwIn') return { restart };
  return { restart, playerId: game.simulation.ball.restart.takerId, ...(game.separateTackles ? { throwsTo: aimThrow(game, input) } : {}) };
}

// The man he would throw to now is marked like the one a pass goes to.
function aimThrow(game, input) {
  const { simulation } = game, { restart } = simulation.ball, receiver = restart.stage === 'ready' ? simulationRuntime(simulation).byId.get(restart.receiverId) : throwReceiver(game, input);
  game.meantPass = receiver && { receiverId: receiver.id, clearMetres: null, outlook: throwOutlook(simulation, receiver) };
  return receiver?.id;
}

const isManualChallenge = action => action === 'slide' || action === 'tackle';

function defenseCommand(game, base, { action, touchSteering, footOnly }) {
  if (isManualChallenge(action) && !derbyCanChallenge(game)) return base;
  if (game.separateTackles && action === 'press') action = 'track';
  return { ...base, defend: true, action, touchSteering, footOnly };
}

// Once everybody stands the match waits for what the player does with a dead ball.
function isAwaited(game, input) {
  const { waiting, othersMove, simulation: { ball: { restart } } } = game;
  if (!waiting || othersMove || input.action) return false;
  return !(waiting === 'throwIn' && game.separateTackles && throwReceiver(game, input)?.id !== restart.receiverId);
}

export function stepDerby(game, input = {}) {
  if (isAwaited(game, input)) return;
  const sim = game.simulation;
  if (sim.match.phase === 'ended') return;
  game.meantPass = null;
  if (input.togglesHelp) game.callsHelp = game.defending && !game.callsHelp;
  const control = game.manual ? command(game, input) : { derby:true };
  stepSimulation(sim, undefined, control);
  game.waiting = control.waiting ?? null;
  game.othersMove = !!control.othersMove;
  rememberRun(game, control);
  trackRebound(game);
  updateSelection(game, input);
  if (sim.ball.restart || sim.match.phase !== 'playing') game.pending = null;
  watchForThePlayer(game);
}

function watchForThePlayer({ simulation, separateTackles, manual, defending, waiting, selectedId }) {
  if (separateTackles && manual && defending && !waiting) watchOpening(simulation, selectedId);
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

const looksOn = match => !match.skipExperimental && match.fieldView === '3d' && match.activeTab === 'pitch';

/* Behind another tab and in the flat view the computer plays on for him. The mode is only his to change, so he has his man back as soon as he looks
   on again. */
export function careerDriver(match) {
  const session = sessions.get(match.simulation);
  if (!session?.manual) return;
  if (!looksOn(match)) { lookAway(session); return; }
  session.looksAway = false;
  return () => {
    const input = session.read();
    updateSelection(session, { ...input, action: input.action === 'switch' ? null : input.action });
    stepDerby(session,input);
  };
}

function lookAway(session) {
  if (session.looksAway) return;
  session.looksAway = true;
  forgetCommands(session);
  clearUncommittedCornerPlan(session);
}
