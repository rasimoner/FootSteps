import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import SANTRA_DATA from '../../data/santra.json';
import { predictSimulationBall } from './ball-physics.js';
import { takesWithBoot } from './ball-taking.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { simulationOpponentArrival, simulationPlayerArrival } from './player-arrival.js';

const { offDegrees, asideMetres, withinMetres, raceSeconds, horizonSeconds } = PLAYER_DEFENCE.looseBall, MOST_OFF = offDegrees * Math.PI / 180;
const { movement: { gaits, arrivalRadius }, ball: { controlRadius, reachableHeight }, clock: { stepSeconds }, pitch } = MATCH_SIM_DATA, { strideMetres } = BODY_DATA.taking, { lateralAcceleration } = SANTRA_DATA.careerDefensiveTurn;

/* A thumb shows where a ball is, not where it will be: whoever runs at a ball that nobody has with the stick on it goes to where his boot meets it, and gets
   there no faster than he can still take it. A stick that shows somewhere else is left alone. Says whether he runs so. */
export function runAtLooseBall(simulation, player, { stick, run, career }) {
  const { ball } = simulation;
  if (!career || !stick.strength || !isLoose(ball, player) || pointDistance(player.position, ball.position) > withinMetres) return false;
  const gait = run ? 'sprint' : stick.strength > SANTRA_DATA.stick.jog ? 'run' : 'jog', meeting = meetingWith(simulation, inGait(player, gait));
  if (!showsBall(player, stick, { ball, place: meeting.place })) return false;
  Object.assign(player, { motionMode: 'manualSteering', gait, target: targetFor(player, meeting.place, paceTo(simulation, player, meeting)) });
  return true;
}

// The player's own passes and shots, and a ball that is somebody's between two touches, are not loose.
function isLoose({ ownerId, carry, heldBy, restart, shot, flight }, { teamId }) {
  return ownerId == null && !carry && heldBy == null && !restart && (!shot || !!shot.saved || !!shot.rebound) && flight?.teamId !== teamId;
}

// How fast he runs is the player's to say, and where he can be in time follows from it.
const inGait = (player, gait) => ({ ...player, limits: { ...player.limits, maxSpeed: player.limits.maxSpeed * gaits[gait] } });

// The first place on the way of the ball where he can have a foot at it, or else where it will be when nobody else has stopped it by then.
function meetingWith(simulation, player) {
  const { ball } = simulation, reach = takesWithBoot(simulation, player) ? strideMetres : controlRadius;
  let seconds = 0, coming = ball;
  for (; seconds < horizonSeconds; seconds += stepSeconds) {
    coming = predictSimulationBall(ball, seconds);
    if (coming.height <= reachableHeight && simulationPlayerArrival(player, coming.position, reach) - player.limits.reactionSeconds <= seconds) break;
  }
  return { place: insidePitch(coming.position), seconds, velocity: coming.velocity };
}

const insidePitch = ({ x, y }) => ({ x: clampSimValue(x, -pitch.length / 2, pitch.length / 2), y: clampSimValue(y, -pitch.width / 2, pitch.width / 2) });

// The stick points at the ball, at the place where he will have it, or somewhere in between.
function showsBall({ position }, stick, { ball, place }) {
  const [toBall, toPlace] = [ball.position, place].map(point => ({ turn: turnBetween(Math.atan2(stick.y, stick.x), wayTo(position, point)), metres: pointDistance(position, point) }));
  if (pointsAt(toBall) || pointsAt(toPlace)) return true;
  return toBall.turn * toPlace.turn < 0 && Math.abs(toBall.turn) + Math.abs(toPlace.turn) < Math.PI / 2;
}

// Close to it the way there turns faster than a thumb follows: then it is enough that he would hardly pass beside it.
function pointsAt({ turn, metres }) {
  const off = Math.abs(turn);
  return off <= MOST_OFF || off < Math.PI / 2 && metres * Math.sin(off) <= asideMetres;
}

/* He is no faster at the place than the ball that rolls on from there, unless somebody else would be there a moment later: then he goes for it with
   all he has. On his way he runs no faster than he can still turn to it. */
function paceTo(simulation, player, meeting) {
  const { place, velocity } = meeting, { position, limits } = player, metres = pointDistance(position, place), way = wayTo(position, place);
  const rollsOn = Math.max(0, velocity.x * Math.cos(way) + velocity.y * Math.sin(way));
  const arriving = isRace(simulation, player, meeting) ? limits.maxSpeed : Math.sqrt(rollsOn ** 2 + 2 * limits.acceleration * metres);
  return Math.min(arriving, turningPace(player, way, metres));
}

// The circle he runs may not be so wide that it goes round the ball.
function turningPace({ velocity }, way, metres) {
  const aside = Math.abs(turnBetween(Math.atan2(velocity.y, velocity.x), way)), bend = Math.sin(Math.min(aside, Math.PI / 2));
  return bend ? Math.sqrt(lateralAcceleration * metres / (2 * bend)) : Infinity;
}

const isRace = ({ teams }, { teamId }, { place, seconds }) => teams.find(({ id }) => id !== teamId).players
  .some(rival => simulationPlayerAvailable(rival) && simulationOpponentArrival(rival, place) <= seconds + raceSeconds);

// So far ahead that he runs at that pace: he slows down for wherever he is sent.
function targetFor({ position, limits }, place, pace) {
  const way = wayTo(position, place), metres = arrivalRadius + pace ** 2 / (2 * limits.acceleration);
  return { x: position.x + Math.cos(way) * metres, y: position.y + Math.sin(way) * metres };
}

const wayTo = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const turnBetween = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
