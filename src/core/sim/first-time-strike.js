import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import SANTRA_DATA from '../../data/santra.json';
import { aerialStrikeKind, strikeOnTheRise } from './aerial-choice.js';
import { predictSimulationBall } from './ball-physics.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { pointDistance } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';
import { chooseStrikeTechnique } from './strike-technique.js';

/* A ball that he strikes as it comes is his for that one moment only, so there is no wind-up for the match to wait for. He sees it
   coming all the same: a moment before, it is known whose boot will meet it, which one, when and where. No save knows about it. */
const { horizontalReach, foreseen, maximumShotDistance, maximumTurn } = RESTART_DATA.aerial, { stepSeconds } = MATCH_SIM_DATA.clock;
const { mostTurn } = SANTRA_DATA.playerShot.halfVolley, SHOWN_METRES = maximumShotDistance;

export function foreseeFirstTimeStrike(simulation) {
  const runtime = simulationRuntime(simulation), known = firstTimeStrike(simulation), next = nextStrike(simulation);
  const beganAt = known?.playerId === next?.playerId ? known?.beganAt : simulation.time;
  runtime.firstTimeStrike = next && { ...next, tick: simulation.tick, beganAt, committedAt: beganAt };
}

// The one that was foreseen at the end of this step or of the last one.
export function firstTimeStrike(simulation) {
  const { firstTimeStrike: strike } = simulationRuntime(simulation);
  return strike && strike.tick >= simulation.tick - 1 ? strike : null;
}

/* He who has asked to strike the ball as it comes lets it come to where he hits it best, instead of playing it at the end of his reach: his
   contact is after that share of this step, or not in it. */
export function askedStrikerId(simulation) {
  const strike = firstTimeStrike(simulation);
  return strike?.asked ? strike.playerId : null;
}

export function askedContactFraction(simulation, { startTime, seconds }) {
  const fraction = (firstTimeStrike(simulation).contactAt - startTime) / seconds;
  return fraction <= 1 ? Math.max(0, fraction) : null;
}

// The boot that he had on its way to the ball, or the one that is there in time when nobody could see it coming.
export function firstTimeBoot(simulation, player, { target, time }) {
  const known = firstTimeStrike(simulation);
  const { technique, foot, beganAt } = known?.playerId === player.id ? known : { ...bootFor(player, simulation.ball, target), beganAt: simulation.time - stepSeconds };
  return { technique, foot, lofted: false, target: { ...target }, beganAt: Math.min(beganAt, time), committedAt: Math.min(beganAt, time) };
}

export function shotLetGo({ tick }, { heldButton }) {
  return heldButton?.tick === tick && heldButton.action === 'shot' ? heldButton.letGo : null;
}

function nextStrike(simulation) {
  const { ball } = simulation;
  if (ball.ownerId != null || ball.heldBy != null) return null;
  return ball.flight?.cross ? nextOffCross(simulation) : nextAskedFor(simulation);
}

// Everybody may meet a cross, each with the goal ahead of him: the first one whom it comes near.
function nextOffCross(simulation) {
  const strikers = simulationRuntime(simulation).players.filter(player => mayMeet(simulation, player));
  const isMet = ({ coming, seconds }) => strikers.find(player => pointDistance(placeAfter(player, seconds), coming.position) <= horizontalReach);
  const moment = strikers.length ? comingMoments(simulation.ball).find(isMet) : null, player = moment && isMet(moment);
  return player ? strikeOf(simulation, player, { ...moment, kind: aerialStrikeKind(player, moment.coming), target: goalAhead(simulation, player), turn: maximumTurn }) : null;
}

// The player has let go of the shot button before the ball has come to him: he strikes it where he hits it best, at the corner he shows.
function nextAskedFor(simulation) {
  const runtime = simulationRuntime(simulation), asked = shotLetGo(simulation, runtime), player = asked && runtime.byId.get(runtime.heldButton.playerId);
  if (!player || !mayMeet(simulation, player)) return null;
  const target = aimOf(simulation, player, asked), moment = bestMoment(simulation.ball, player, target);
  return moment ? strikeOf(simulation, player, { ...moment, kind: strikeOnTheRise(moment.coming), target, turn: mostTurn, asked: true }) : null;
}

function bestMoment(ball, player, target) {
  const { aheadMetres, reachMetres } = foreseen, reached = comingMoments(ball).map(moment => {
    const place = placeAfter(player, moment.seconds), way = pointDistance(target, place), ahead = { x: place.x + (target.x - place.x) / way * aheadMetres, y: place.y + (target.y - place.y) / way * aheadMetres };
    return { ...moment, off: pointDistance(moment.coming.position, ahead), away: pointDistance(moment.coming.position, place) };
  }).filter(({ away }) => away <= reachMetres);
  return reached.reduce((best, next) => !best || next.off < best.off ? next : best, null);
}

function comingMoments(ball) {
  const moments = [{ coming: ball, seconds: 0 }];
  while (moments.at(-1).seconds < foreseen.latestSeconds) moments.push({ coming: predictSimulationBall(moments.at(-1).coming, foreseen.lookSeconds), seconds: moments.at(-1).seconds + foreseen.lookSeconds });
  return moments;
}

function mayMeet({ ball, tick }, player) {
  return player.slot !== 'GK' && simulationPlayerAvailable(player) && (ball.excludedId !== player.id || tick >= ball.controlAfterTick)
    && pointDistance(player.position, ball.position) <= foreseen.nearMetres;
}

// What he who stands and waits for the ball with his shot let go is going to strike it at.
export function placeToStrikeAt(simulation, player) {
  const runtime = simulationRuntime(simulation), asked = shotLetGo(simulation, runtime);
  const waits = asked && runtime.heldButton.playerId === player.id && simulation.ball.ownerId == null && Math.hypot(player.velocity.x, player.velocity.y) < foreseen.standsBelowSpeed;
  return waits && pointDistance(player.position, goalAhead(simulation, player)) <= maximumShotDistance ? aimOf(simulation, player, asked) : null;
}

const goalAhead = ({ teams }, { teamId }) => ({ x: teams.find(({ id }) => id === teamId).direction * MATCH_SIM_DATA.pitch.length / 2, y: 0 });

function aimOf(simulation, player, asked) {
  const { position } = player;
  if (asked?.x || asked?.y) return { x: position.x + asked.x * SHOWN_METRES, y: position.y + asked.y * SHOWN_METRES };
  return goalAhead(simulation, player);
}

const placeAfter = ({ position, velocity }, seconds) => ({ x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds });

function strikeOf({ time }, player, { coming, seconds, kind, target, turn, asked = false }) {
  if (!['volley', 'halfVolley'].includes(kind) || Math.abs(bearingOf(player, coming.position, target)) > turn * Math.PI) return null;
  return { playerId: player.id, action: 'shot', style: kind, lofted: false, ...bootFor(player, coming, target), contactAt: time + seconds, target, asked,
    met: { position: coming.position, height: coming.height } };
}

function bootFor(player, { position }, target) {
  const { technique, foot } = chooseStrikeTechnique({ action: 'shot', lofted: false, distance: pointDistance(position, target), bearing: bearingOf(player, position, target), ballSide: sideOf(player, position) });
  return { technique, foot };
}

const sideOf = ({ position, heading }, ball) => (ball.y - position.y) * Math.cos(heading) - (ball.x - position.x) * Math.sin(heading);

function bearingOf({ heading }, from, to) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x) - heading;
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
