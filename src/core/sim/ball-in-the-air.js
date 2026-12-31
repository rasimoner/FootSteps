// Whether a ball is anybody's who gets to it: not a shot on its way, not one that somebody has, and not a dead one.
export function isAnybodysBall({ ball, referee, match }) {
  if (match.phase !== 'playing' || referee.stoppage || ball.restart) return false;
  const isShot = ball.shot && !ball.shot.saved && !ball.shot.rebound;
  return ball.ownerId == null && ball.heldBy == null && !ball.carry && !isShot;
}
