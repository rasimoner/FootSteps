import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance, projectOntoSegment, subtractPoints, vectorLength } from './geometry.js';
import { jockey } from './jockeying.js';

const { withinMetres, stepMetres, keepsOffMetres, leadSeconds, runsAfterSpeed } = PLAYER_DEFENCE.stance;

/* Near the man on the ball the player's man stands up to him by himself, for as long as he is not told to sprint or to do something else. The stick
   leads him all the same: only his body turns to the man, and his steps get short. */
export function standsUpToHim(player, { action, career, run, stick, victim }) {
  if (!career || action || run || !stick.strength) return false;
  return !!victim && victim.teamId !== player.teamId && pointDistance(player.position, victim.position) <= withinMetres;
}

// One who gets away from him he turns and runs after.
export function stepUpToHim(player, { stick, victim }) {
  const step = stepMetres * stick.strength, target = roundHisBody(player, { x: player.position.x + stick.x * step, y: player.position.y + stick.y * step }, victim);
  if (speedAway(player, victim) > runsAfterSpeed) Object.assign(player, { motionMode: 'manualSteering', gait: 'run', target });
  else jockey(player, victim, target);
}

/* He does not run into the man: where the stick leads through that one's body he goes along with him, and round him on the side the stick points
   past. */
function roundHisBody({ position }, target, victim) {
  const body = { x: victim.position.x + victim.velocity.x * leadSeconds, y: victim.position.y + victim.velocity.y * leadSeconds };
  const past = subtractPoints(projectOntoSegment(body, position, target), body);
  if (vectorLength(past) >= keepsOffMetres) return target;
  const here = subtractPoints(position, body), metres = vectorLength(here) || 1;
  const way = { x: here.x / metres + past.x / keepsOffMetres, y: here.y / metres + past.y / keepsOffMetres }, share = keepsOffMetres / (vectorLength(way) || 1);
  return { x: body.x + way.x * share, y: body.y + way.y * share };
}

function speedAway({ position }, victim) {
  const way = subtractPoints(victim.position, position);
  return (way.x * victim.velocity.x + way.y * victim.velocity.y) / (vectorLength(way) || 1);
}
