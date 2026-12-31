import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { fallAfterMiss } from './acrobatic-strike.js';
import { simulationPlayerAvailable, isInShoulderRun } from './duel-state.js';
import { emitSimulationEvent } from './ball-events.js';
import { isAnybodysBall } from './ball-in-the-air.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { pointDistance } from './geometry.js';
import { headMeeting, meetingOnHisWay, secondsToHead } from './head-meeting.js';
import { foreheadFace } from './header-flight.js';
import { aerialSkill, foreheadHeight } from './leap-body.js';
import { foreseeAerialDuel } from './aerial-duel.js';
import { beginLeap, followLeap, isLeaping, leapLeadSeconds, standBefore } from './leap.js';
import { metresFromOwnGoal } from './own-goal.js';
import { targetAtPace } from './paced-run.js';
import { headerAim } from './header-choice.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';

const { contest, leap: { mistimesSeconds, mistimesSkillSeconds }, meeting: { keepsAtItSeconds } } = AERIAL, STEP = MATCH_SIM_DATA.clock.stepSeconds;

/* Every ball in the air is somebody's to go up for: a cross and a corner, a long pass, a punt, a throw, a clearance. In each team the one who can have his
   head to it first goes there; when a rival is near, or it is a cross, he leaps for it instead of letting it come down. */
export function prepareAerialChallenges(simulation, control) {
  if (!usesCareerGameplayRules(simulation)) return;
  const { players } = simulationRuntime(simulation), now = simulation.time - STEP;
  for (const player of players.filter(isLeaping)) { fallAfterMiss(simulation, player, now); followLeap(player, now); }
  foreseeAerialDuel(simulation, now);
  const latest = isAnybodysBall(simulation) ? secondsToHead(simulation.ball) : null;
  if (latest == null) return;
  const challenges = simulation.teams.map(team => firstInTheAir(simulation, team, { latest, control }));
  challenges.forEach((challenge, index) => { if (challenge && goesUpFor(simulation, challenge, challenges[1 - index])) goUp(simulation, challenge, now); });
}

// Nobody else of a team goes up while one of them is in the air already.
function firstInTheAir(simulation, team, { latest, control }) {
  if (team.players.some(isLeaping)) return null;
  const { ball } = simulation, meetings = team.players.filter(player => canGoUp(simulation, player)).map(player => {
    const isLed = player.id === control?.playerId, meeting = (isLed ? meetingOnHisWay : headMeeting)(player, ball, latest);
    return meeting && { player, team, meeting, isLed };
  }).filter(Boolean);
  const costOf = ({ player, meeting }) => meeting.seconds - (player.role === 'aerial' ? keepsAtItSeconds : 0);
  return meetings.reduce((first, next) => !first || costOf(next) < costOf(first) ? next : first, null);
}

function canGoUp(simulation, player) {
  const { ball, tick } = simulation, { duel } = player;
  return player.slot !== 'GK' && simulationPlayerAvailable(player) && !duel.unsteady && !duel.tackle && !isInShoulderRun(simulation, player)
    && (ball.excludedId !== player.id || tick >= ball.controlAfterTick);
}

function goesUpFor(simulation, challenge, rival) {
  const { ball: { flight, teamId } } = simulation, { team, meeting } = challenge;
  if (flight?.cross || isContested(meeting, rival?.meeting)) return true;
  const rivals = simulation.teams.find(({ id }) => id !== team.id).players.filter(({ sentOff }) => !sentOff), room = Math.min(...rivals.map(({ position }) => pointDistance(position, meeting.position)));
  return room <= contest.pressedWithinMetres || teamId !== team.id && metresFromOwnGoal(meeting.position, team) <= contest.ownHalfMetres && room <= contest.headsWithinMetres;
}

const isContested = (own, rival) => !!rival && Math.abs(rival.seconds - own.seconds) <= contest.withinSeconds && pointDistance(rival.position, own.position) <= contest.withinMetres;

function goUp(simulation, { player, team, meeting, isLed }, now) {
  const { position: place, height, seconds, velocity } = meeting, face = foreheadFace({ place, velocity }, headerAim(simulation, { player, team, place }));
  if (seconds <= leapLeadSeconds(height - foreheadHeight(player)) + STEP / 2) {
    const runs = Math.hypot(player.velocity.x, player.velocity.y) >= AERIAL.leap.runningSpeed;
    beginLeap(player, { contactAt: now + seconds, place, height, face, runs, mistimed: mistimingOf(simulation, player) });
    emitSimulationEvent(simulation, { type: 'leap', time: now, fromId: player.id, teamId: team.id, fromPos: { ...player.position }, toPos: { ...place }, height });
    followLeap(player, now);
  } else if (!isLed) runFor(player, { stand: standBefore(place, face), seconds, isEarly: simulation.ball.teamId !== team.id });
}

const mistimingOf = (simulation, player) => (drawSimulationRandom(simulation) * 2 - 1) * (mistimesSeconds - mistimesSkillSeconds * aerialSkill(player));

/* A defender goes there at once and waits for it; an attacker comes with a run, so that he is there as the ball is and takes the run with him into the
   air. */
function runFor(player, { stand, seconds, isEarly }) {
  const pace = pointDistance(player.position, stand) / seconds;
  Object.assign(player, { role: 'aerial', gait: 'sprint', motionMode: null, coveringId: null, laneTargetId: null, target: isEarly ? stand : targetAtPace(player, stand, pace) });
}
