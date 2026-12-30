import { breakRunners, isFastBreak } from './fast-break.js';
import { supportSpots } from './support-spots.js';
import { simAnchorPosition } from './team-shape.js';

/* Who does something for the man on the ball, and where: those who run at the line when the ball has just been won, and those who come
   for it. Nobody does two things at once, and whom a pass is on its way to waits for that. */
export function careerHelpers({ simulation, team, shape, available: everybody }) {
  const available = everybody.filter(({ id }) => id !== simulation.ball.flight?.toId);
  const runners = isFastBreak(simulation, team) ? breakRunners(available).map(player => ({ player, role: 'depth', target: simAnchorPosition(team, player, shape) })) : [];
  const free = available.filter(candidate => !runners.some(({ player }) => player === candidate));
  return [...runners, ...supportSpots({ simulation, team, shape, available: free }).map(helper => ({ ...helper, role: 'support' }))];
}
