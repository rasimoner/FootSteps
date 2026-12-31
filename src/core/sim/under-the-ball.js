import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import { askedAim } from './asked-header.js';
import { firstMeeting, firstToHead, isToBeHeaded, meetingInTheAir } from './coming-in-the-air.js';
import { predictSimulationBall, simulationBallDescentSeconds } from './ball-physics.js';
import { pointDistance } from './geometry.js';
import { headMeeting } from './head-meeting.js';
import { foreheadFace } from './header-flight.js';
import { isAnybodysBall } from './ball-in-the-air.js';
import { standBefore } from './leap.js';
import { targetAtPace } from './paced-run.js';
import { airRequestOf } from './steered-man.js';

const { offDegrees, nearMetres, nearSeconds, shuffleSpeed, backTurnedDegrees, waits } = AERIAL.asked.help, { aheadMetres: bootAheadMetres } = RESTART_DATA.aerial.foreseen, { stepSeconds: STEP } = MATCH_SIM_DATA.clock, RADIANS = Math.PI / 180;

/* A thumb cannot tell where a high ball is going to come down. The man whom the player plays gets there in time by himself when he has pressed for it, when
   his thumb rests and nobody of his is sooner, or when it shows more or less that way; a thumb that clearly shows somewhere else is left alone. */
export function runUnderBall(simulation, player, control) {
  const way = wayUnderBall(simulation, player, control);
  if (!way) return false;
  const pace = way.metres / way.seconds, target = targetAtPace(player, way.stand, pace);
  if (pace > shuffleSpeed) Object.assign(player, { motionMode: 'manualSteering', gait: 'sprint', target });
  else Object.assign(player, { motionMode: 'watch', gait: 'run', target, facingTarget: looksAt(simulation, player) });
  return true;
}

/* With a step or two to go he has his eyes on the ball. If the player has left him with his back to the goal he stays like that: it is how he has to stand
   for a bicycle kick. */
function looksAt({ ball, teams }, { teamId, heading, position }) {
  const { direction } = teams.find(({ id }) => id === teamId), offGoal = Math.acos(Math.cos(heading) * direction);
  return offGoal < Math.PI - backTurnedDegrees * RADIANS ? { ...ball.position } : { x: position.x + Math.cos(heading), y: position.y + Math.sin(heading) };
}

// Where he has to be for it, how far that is and how long he has; null when he does not go there.
export function wayUnderBall(simulation, player, { stick, career }) {
  if (!career || !isAnybodysBall(simulation)) return null;
  const isAsked = !!airRequestOf(simulation, player), team = simulation.teams.find(({ id }) => id === player.teamId), way = wayToBall(simulation, { player, team, isAsked });
  if (!way || isAsked) return way;
  if (!isToBeHeaded(simulation, team, way)) return null;
  return (stick.strength ? isMeant(stick, player, way) : firstToHead(simulation, team) === player) ? way : null;
}

const wayToBall = (simulation, { player, team, isAsked }) => wayToVolley(simulation, { player, team }) ?? wayToHead(simulation, { player, team }) ?? (isAsked ? wayToBoot(simulation, player) : null);

function wayToHead(simulation, { player, team }) {
  const meeting = headMeeting(player, simulation.ball);
  if (!meeting) return null;
  const { position: place, velocity, seconds } = meeting, stand = standBefore(place, foreheadFace({ place, velocity }, askedAim(simulation, { player, team, place })));
  return { stand, position: place, seconds, metres: pointDistance(player.position, stand) };
}

// One that comes down to his waist where he stands anyway he does not go to meet with his head, unless a rival has his there before.
function wayToVolley({ ball, teams }, { player, team }) {
  const meeting = atHisWaist(ball, player);
  if (!meeting) return null;
  const rival = firstMeeting(ball, teams.find(({ id }) => id !== team.id));
  return rival && rival.seconds <= meeting.seconds ? null : stepBefore(player, meeting);
}

function atHisWaist(ball, player) {
  const { lowest, highest, withinMetres, lookSeconds } = waits, latest = simulationBallDescentSeconds(ball, lowest);
  if (latest === Infinity) return null;
  for (let seconds = simulationBallDescentSeconds(ball, highest); seconds <= latest; seconds += lookSeconds) {
    const { position: place } = predictSimulationBall(ball, seconds);
    if (pointDistance(place, player.position) <= withinMetres) return { place, seconds };
  }
  return null;
}

// One that never comes as high as his head he meets a step before it is there.
function wayToBoot(simulation, player) {
  const meeting = meetingInTheAir(simulation, player);
  return meeting && stepBefore(player, meeting);
}

function stepBefore(player, { place, seconds }) {
  const metres = pointDistance(player.position, place), share = Math.max(0, metres - bootAheadMetres) / (metres || 1);
  const stand = { x: player.position.x + (place.x - player.position.x) * share, y: player.position.y + (place.y - player.position.y) * share };
  return { stand, position: place, metres: metres * share, seconds: Math.max(STEP, seconds) };
}

// Once he is nearly there, a moment before the ball is, the thumb already shows where it is to go.
function isMeant(stick, { position }, { stand, metres, seconds }) {
  const cosine = ((stand.x - position.x) * stick.x + (stand.y - position.y) * stick.y) / (metres || 1);
  return cosine >= Math.cos(offDegrees * RADIANS) || metres <= nearMetres && seconds <= nearSeconds;
}
