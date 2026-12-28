import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationDurationTicks, simulationPlayerAvailable } from './duel-state.js';
import { simulationRuntime } from './simulation-runtime.js';
import { predictSimulationBall } from './ball-physics.js';
import { pointDistance, projectOntoSegment, subtractPoints } from './geometry.js';

const { sqrt, min, max, hypot } = Math;
const settings = BODY_DATA.taking, STEP = MATCH_SIM_DATA.clock.stepSeconds;

/* The other team's ball is his once his boot is on it, not when he comes near. Who is first to it is settled as for any
   other ball; from then on he goes for it, and whose boot meets it in the meantime has it. */
export function takesWithBoot(simulation, { teamId, slot }) {
  const { ball } = simulation;
  return usesCareerGameplayRules(simulation) && slot !== 'GK' && teamId !== ball.teamId && isLowBall(ball) && !hasItsOwnWay(ball);
}

// A shot is blocked with the body, and a trick, a cross and a restart have their own rules for who gets to the ball.
const hasItsOwnWay = ({ shot, flight, restart }) => shot && !shot.saved && !shot.rebound || flight?.cross || restart;

const isLowBall = ({ height }) => height < MATCH_SIM_DATA.ball.firstTouch.chestHeight;

// The one who is going for the ball now, if he still can.
export function takerOf(simulation) {
  const { taking } = simulation.ball, player = taking && simulationRuntime(simulation).byId.get(taking.playerId);
  return player && simulation.tick <= taking.untilTick && simulationPlayerAvailable(player) && takesWithBoot(simulation, player) ? player : null;
}

export function goForBall(simulation, player) {
  simulation.ball.taking = { playerId: player.id, untilTick: simulation.tick + simulationDurationTicks(settings.patienceSeconds) };
}

/* He runs at it with all he has instead of keeping his distance, and does not slow down on the way: one that rolls away
   from him would never be his. The stick leads where it leads. */
export function sendTakerToBall(simulation, control) {
  const player = takerOf(simulation), { ball } = simulation;
  if (!player || player.id === control?.playerId || player.duel.tackle) return;
  const { position } = predictSimulationBall(ball, STEP), way = subtractPoints(position, player.position), through = 1 + settings.throughMetres / max(hypot(way.x, way.y), Number.EPSILON);
  Object.assign(player, { target: { x: player.position.x + way.x * through, y: player.position.y + way.y * through }, gait: 'sprint', motionMode: null });
}

/* He cannot go for it through the one who shields it or has it close at his feet, nor again and again: when he has not got
   there in time he has it only if it comes to his feet, until somebody has played it. */
export function mayGoForBall({ ball, tick }, player, carrier) {
  if (ball.taking?.playerId === player.id && tick > ball.taking.untilTick) return false;
  if (carrier && !ball.carry?.skill && isAtHisFeet(ball, carrier)) return false;
  return !carrier || pointDistance(projectOntoSegment(carrier.position, player.position, ball.position), carrier.position) > settings.shieldMetres;
}

const isAtHisFeet = ({ position }, player) => pointDistance(position, player.position) <= settings.closeMetres;

// He has pushed it ahead of him: until he is there again it is nobody's.
export function isPushedAhead({ ball }, player) {
  return ball.ownerId == null && ball.carry?.playerId === player.id && !ball.carry.skill && !isAtHisFeet(ball, player);
}

/* A ball that has just been struck is past a man before his foot has moved: for that moment he stops it only when it runs into his legs. */
export function isStruckPastHim({ ball: { flight }, time }, { startTime = time - STEP }) {
  return !!flight && !flight.cross && startTime < flight.launchTick * STEP + settings.reflexSeconds;
}

export function legsContactFraction({ position }, previous, { before, after }) {
  const offset = subtractPoints(before.position, previous), travel = subtractPoints(subtractPoints(after.position, position), offset);
  const comesAtHim = offset.x * travel.x + offset.y * travel.y < 0;
  return comesAtHim ? bootContactShare(offset, travel, { stride: settings.legsMetres, reach: settings.legsMetres }) : null;
}

/* The share of this step after which his boot is at the ball, null when it is not in this step: at a stride's length, or,
   if it passes him farther off than that, where a leg he stretches gets to it. One it is `shielded` from has it only right
   at his feet. */
export function bootContactFraction({ position }, previous, { before, after, stretches, shielded }) {
  const offset = subtractPoints(before.position, previous), stride = shielded ? settings.feetMetres : settings.strideMetres;
  return bootContactShare(offset, subtractPoints(subtractPoints(after.position, position), offset), { stride, reach: stretches ? settings.stretchMetres : stride });
}

// Whether a leg he stretches is at the ball after that share of the step.
export function lungeReaches({ position }, previous, { before, after, fraction }) {
  const at = (from, to) => ({ x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction });
  return pointDistance(at(previous, position), at(before.position, after.position)) <= settings.stretchMetres;
}

function bootContactShare(offset, travel, { stride = settings.strideMetres, reach = settings.stretchMetres } = {}) {
  const squared = travel.x ** 2 + travel.y ** 2, product = offset.x * travel.x + offset.y * travel.y, distance = offset.x ** 2 + offset.y ** 2;
  if (distance <= stride ** 2) return 0;
  if (product >= 0) return distance <= reach ** 2 ? 0 : null;
  const root = product ** 2 - squared * (distance - stride ** 2), share = (-product - sqrt(max(0, root))) / squared;
  return share <= 1 && distance - product ** 2 / squared <= reach ** 2 ? share : null;
}

/* Whose boot will be at the other team's ball in a moment, when and where, as far as anybody can tell now: he stretches his
   leg for it before he has it. */
export function foreseeSimulationTaking(simulation) {
  const { ball } = simulation;
  if (ball.heldBy != null) return null;
  const tackle = foreseeTackle(simulation), runner = ball.ownerId == null ? foreseeRunner(simulation) : null;
  return tackle && !(runner?.time < tackle.time) ? tackle : runner;
}

function foreseeTackle({ teams, ball, tick, time }) {
  const tackles = teams.filter(({ id }) => id !== ball.teamId).flatMap(({ players }) => players).filter(({ duel }) => duel.tackle?.kind === 'standing' && duel.tackle.contactTick >= tick);
  const [first] = tackles.sort((left, right) => left.duel.tackle.contactTick - right.duel.tackle.contactTick);
  if (!first) return null;
  const { aim, contactTick } = first.duel.tackle, seconds = (contactTick - tick) * STEP;
  return { playerId: first.id, time: time + seconds, position: whereBootLands(aim, wherePlayed(ball, seconds)) };
}

// A ball that is at somebody's feet goes on with him.
function wherePlayed(ball, seconds) {
  const { ownerId, position, velocity } = ball;
  return ownerId == null ? predictSimulationBall(ball, seconds).position : { x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds };
}

// A tackle wins a ball that is this near to where he aims, so his boot comes down on it there.
function whereBootLands(aim, ball) {
  const off = subtractPoints(ball, aim), share = min(1, MATCH_SIM_DATA.duels.footRadius / max(hypot(off.x, off.y), Number.EPSILON));
  return { x: aim.x + off.x * share, y: aim.y + off.y * share };
}

function foreseeRunner(simulation) {
  const { ball } = simulation, { players, byId } = simulationRuntime(simulation), taker = takerOf(simulation), carrier = byId.get(ball.carry?.playerId);
  const takers = taker ? [taker] : players.filter(player => takesWithBoot(simulation, player) && simulationPlayerAvailable(player) && mayGoForBall(simulation, player, carrier));
  const latest = taker ? settings.foreseenSeconds : min(settings.foreseenSeconds, secondsToCarrier(simulation));
  const first = takers.map(player => ({ player, seconds: secondsToBoot(player, ball, player === taker ? secondsToCarrier(simulation) : Infinity) })).reduce((best, next) => next.seconds < best.seconds ? next : best, { seconds: latest });
  return first.player ? { playerId: first.player.id, time: simulation.time + first.seconds, position: predictSimulationBall(ball, first.seconds).position } : null;
}

function secondsToBoot({ position, velocity }, ball, latest) {
  const ahead = settings.foreseenSeconds, travel = subtractPoints(predictSimulationBall(ball, ahead).position, ball.position), offset = subtractPoints(ball.position, position);
  const way = { x: travel.x / ahead - velocity.x, y: travel.y / ahead - velocity.y };
  const share = bootContactShare(offset, { x: way.x * ahead, y: way.y * ahead }), seconds = share == null ? Infinity : share * ahead;
  return latest < seconds && hypot(offset.x + way.x * latest, offset.y + way.y * latest) <= settings.stretchMetres ? latest : seconds;
}

// The one who has pushed it ahead of him plays it again as soon as he can.
function secondsToCarrier({ ball, tick }) {
  return ball.carry ? max(0, ball.controlAfterTick - tick) * STEP : Infinity;
}
