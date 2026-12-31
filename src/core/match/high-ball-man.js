import { comesInTheAir, firstMeeting, isToBeHeaded } from '../sim/coming-in-the-air.js';

/* A high ball of the player's own team is on its way, and somebody has to go up for it: from then on he has the man in his hand who can have his head to it
   first, and not the one who has sent it. Gives that man, or null when nobody is to be changed. Each ball is answered once; `followedHigh` says which. */
export function manUnderOwnBall(game) {
  const { simulation, team, defending, selectedId } = game, { ball } = simulation, { flight } = ball;
  if (defending || flight?.teamId !== team.id || game.followedHigh === flight.eventIndex) return null;
  const meeting = firstMeeting(ball, team);
  if (!meeting || !isToBeHeaded(simulation, team, meeting)) return null;
  game.followedHigh = flight.eventIndex;
  const present = team.players.find(({ id }) => id === selectedId);
  return meeting.player === present || selectedId !== flight.fromId && comesInTheAir(simulation, present) ? null : meeting.player;
}
