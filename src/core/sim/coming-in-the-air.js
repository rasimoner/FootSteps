import AERIAL from '../../data/aerial-play.json';
import { isAnybodysBall } from './ball-in-the-air.js';
import { predictSimulationBall } from './ball-physics.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { pointDistance } from './geometry.js';
import { headMeeting, secondsToHead } from './head-meeting.js';
import { highestHead } from './leap-body.js';
import { simulationPlayerArrival } from './player-arrival.js';

const { asked: { coming: settings }, contest, leap: { fullRunSpeed } } = AERIAL;

/* The first moment at which a ball that nobody has comes through the air to where this man can be by then, so that he can have his head or his boot to it
   before it is down, or so many seconds too late; null when it does not. */
export function meetingInTheAir(simulation, player, lateSeconds = 0) {
  if (!isAnybodysBall(simulation) || player.slot === 'GK') return null;
  const highest = highestHead(player, fullRunSpeed);
  for (let seconds = 0; seconds <= settings.horizonSeconds; seconds += settings.lookSeconds) {
    const { position, height } = predictSimulationBall(simulation.ball, seconds);
    if (height >= settings.lowestMetres && height <= highest && simulationPlayerArrival(player, position, settings.withinMetres) - player.limits.reactionSeconds <= seconds + lateSeconds) return { place: position, height, seconds };
  }
  return null;
}

export const comesInTheAir = (simulation, player) => !!meetingInTheAir(simulation, player);

// Nor is a ball lost on him that he may still get to with a last step and a leap.
export const nearlyComesInTheAir = (simulation, player) => !!meetingInTheAir(simulation, player, settings.nearlySeconds);

// Who of a team can have his head to the ball first, null when there is no such ball or no such man.
export const firstToHead = (simulation, team) => isAnybodysBall(simulation) ? firstMeeting(simulation.ball, team)?.player ?? null : null;

/* When and where that is. */
export function firstMeeting(ball, { players }) {
  const latest = secondsToHead(ball);
  if (latest == null) return null;
  const meetings = players.filter(player => player.slot !== 'GK' && simulationPlayerAvailable(player) && ball.excludedId !== player.id).map(player => ({ player, ...headMeeting(player, ball, latest) }));
  return meetings.filter(({ seconds }) => seconds != null).reduce((best, next) => !best || next.seconds < best.seconds ? next : best, null);
}

/* Whether the man of this team who meets the ball so goes up for it: a cross, one of theirs, or one that a rival can have as soon. Any other high ball of
   his own team he takes down with his chest or his foot. */
export function isToBeHeaded({ teams, ball }, team, { position, seconds }) {
  if (ball.flight?.cross || ball.teamId !== team.id) return true;
  const rival = firstMeeting(ball, teams.find(({ id }) => id !== team.id));
  return !!rival && Math.abs(rival.seconds - seconds) <= contest.withinSeconds && pointDistance(rival.position, position) <= contest.withinMetres;
}
