import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance, projectOntoSegment, subtractPoints, vectorLength } from './geometry.js';
import { jockey } from './jockeying.js';

const { withinMetres, stepMetres, keepsOffMetres, passesFrom, leadSeconds, runsAfterSpeed } = PLAYER_DEFENCE.stance;

/* Near the man on the ball the player's man stands up to him by himself, for as long as he is not told to sprint or to do something else. The stick
   leads him all the same: only his body turns to the man, and his steps get short. */
export function standsUpToHim(player, { action, career, run, stick, victim }) {
  if (!career || action || run || !stick.strength) return false;
  return !!victim && victim.teamId !== player.teamId && pointDistance(player.position, victim.position) <= withinMetres;
}

// One who gets away from him he turns and runs after.
export function stepUpToHim(player, { stick, victim }) {
  const step = stepMetres * stick.strength, target = roundHisBody(player, { x: player.position.x + stick.x * step, y: player.position.y + stick.y * step }, { victim, keepsOffMetres });
  if (speedAway(player, victim) > runsAfterSpeed) Object.assign(player, { motionMode: 'manualSteering', gait: 'run', target });
  else jockey(player, victim, target);
}

/* He does not run into the man: where his way leads through that one's body he goes along with him, and the more his way points past him, the
   more he goes round him on that side, until he is as good as past. */
export function roundHisBody({ position }, target, { victim, keepsOffMetres }) {
  const body = { x: victim.position.x + victim.velocity.x * leadSeconds, y: victim.position.y + victim.velocity.y * leadSeconds }, here = subtractPoints(position, body);
  const past = subtractPoints(projectOntoSegment(body, position, target), body), aside = vectorLength(past) / keepsOffMetres;
  if (aside >= passesFrom || leadsAway(subtractPoints(target, position), here)) return target;
  const straight = (1 - aside) / (vectorLength(here) || 1), way = { x: here.x * straight + past.x / keepsOffMetres, y: here.y * straight + past.y / keepsOffMetres };
  const share = keepsOffMetres / (vectorLength(way) || 1);
  return { x: body.x + way.x * share, y: body.y + way.y * share };
}

const leadsAway = (way, here) => way.x * here.x + way.y * here.y >= 0;

function speedAway({ position }, victim) {
  const way = subtractPoints(victim.position, position);
  return (way.x * victim.velocity.x + way.y * victim.velocity.y) / (vectorLength(way) || 1);
}
