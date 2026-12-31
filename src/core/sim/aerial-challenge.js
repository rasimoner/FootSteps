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
import { askedAim } from './asked-header.js';
import { headerAim } from './header-choice.js';
import { airRequestOf } from './steered-man.js';
import { wayUnderBall } from './under-the-ball.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';

const { contest, leap: { mistimesSeconds, mistimesSkillSeconds }, meeting: { keepsAtItSeconds }, asked: { help: { firstBySeconds } } } = AERIAL, STEP = MATCH_SIM_DATA.clock.stepSeconds;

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

/* Nobody else of a team goes up while one of them is in the air already. The man whom the player plays goes before the others when he is on his way
   there. */
function firstInTheAir(simulation, team, { latest, control }) {
  if (team.players.some(isLeaping)) return null;
  const { ball } = simulation, meetings = team.players.filter(player => canGoUp(simulation, player)).map(player => {
    const isLed = player.id === control?.playerId, goesThere = isLed && !!wayUnderBall(simulation, player, control), meeting = (isLed && !goesThere ? meetingOnHisWay : headMeeting)(player, ball, latest);
    return meeting && { player, team, meeting, isLed, goesThere, isPlayers: isLed || isSentByPlayer(simulation, player, control) };
  }).filter(Boolean);
  const costOf = ({ player, meeting, goesThere }) => meeting.seconds - (goesThere ? firstBySeconds : player.role === 'aerial' ? keepsAtItSeconds : 0);
  return meetings.reduce((first, next) => !first || costOf(next) < costOf(first) ? next : first, null);
}

// The one whom a ball of the player's own team is meant for.
const isSentByPlayer = (simulation, { id, teamId }, control) => !!control?.career && simulation.ball.flight?.toId === id && simulationRuntime(simulation).byId.get(control.playerId)?.teamId === teamId;

function canGoUp(simulation, player) {
  const { ball, tick } = simulation, { duel } = player;
  return player.slot !== 'GK' && simulationPlayerAvailable(player) && !duel.unsteady && !duel.tackle && !isInShoulderRun(simulation, player)
    && (ball.excludedId !== player.id || tick >= ball.controlAfterTick);
}

/* With the ball to himself the man whom the player plays takes it down for him, though a rival is not far, and so does the one whom he has sent it to:
   heading it on would give away what the player has not even been asked about. */
function goesUpFor(simulation, challenge, rival) {
  const { ball: { flight, teamId } } = simulation, { team, player, meeting, isPlayers } = challenge;
  if (flight?.cross || airRequestOf(simulation, player) || isContested(meeting, rival?.meeting)) return true;
  if (isPlayers && teamId === team.id) return false;
  return isPressed(simulation, challenge);
}

// A rival near enough to have it as well if it comes down; in his own half, one who is a good deal farther off.
function isPressed({ teams, ball }, { team, meeting: { position: place } }) {
  const room = Math.min(...teams.find(({ id }) => id !== team.id).players.filter(({ sentOff }) => !sentOff).map(({ position }) => pointDistance(position, place)));
  return room <= contest.pressedWithinMetres || ball.teamId !== team.id && metresFromOwnGoal(place, team) <= contest.ownHalfMetres && room <= contest.headsWithinMetres;
}

const isContested = (own, rival) => !!rival && Math.abs(rival.seconds - own.seconds) <= contest.withinSeconds && pointDistance(rival.position, own.position) <= contest.withinMetres;

function goUp(simulation, { player, team, meeting, isLed }, now) {
  const { position: place, height, seconds, velocity } = meeting, face = foreheadFace({ place, velocity }, (isLed ? askedAim : headerAim)(simulation, { player, team, place }));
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
