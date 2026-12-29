import MATCH_SIM_DATA from '../../data/match-sim.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { pointDistance } from './geometry.js';
import { goalSideOf } from './own-goal.js';
import { faceSimulationPlayer } from './player-movement.js';
import { angleBetween, bearing } from './shielding.js';

const { cos, sin, sign, abs, PI } = Math, settings = PLAYER_DEFENCE.jockey;

/* He stands up to the man on the ball: on his toes, half turned the way that one goes, so that he can go with him, and with his eyes on him.
   Near his place he takes short steps; one who gets away from him he runs after. */
export function jockey(player, rival, target) {
  const left = pointDistance(player.position, target);
  if (left > settings.runsFromMetres) { Object.assign(player, { motionMode: null, gait: 'sprint', target }); return; }
  Object.assign(player, { motionMode: 'jockey', gait: left > settings.hurriesFromMetres ? 'run' : 'jog', target, facingTarget: halfTurned(player, rival) });
  // Where he wants to be already, there is no step that would turn him.
  if (left <= MATCH_SIM_DATA.movement.arrivalRadius) faceSimulationPlayer(player, player.facingTarget);
}

// Between him and the goal, where he will be by the time a man has got there.
export function goalSidePlace({ position, velocity }, metres, team) {
  return goalSideOf({ x: position.x + velocity.x * settings.leadSeconds, y: position.y + velocity.y * settings.leadSeconds }, metres, team);
}

function halfTurned(player, rival) {
  const at = bearing(player.position, rival.position), look = at + sideHeGoes(player, rival, at) * settings.halfTurnDegrees * PI / 180;
  return { x: player.position.x + cos(look), y: player.position.y + sin(look) };
}

// The way the other man goes, or turns to go; while he does neither the defender stays as he stands.
function sideHeGoes(player, { velocity, heading }, at) {
  const across = velocity.y * cos(at) - velocity.x * sin(at), turned = sin(angleBetween(at, heading));
  if (abs(across) > settings.followsFromSpeed) return sign(across);
  if (abs(turned) > settings.followsFromTurn) return sign(turned);
  return sign(angleBetween(at, player.heading)) || 1;
}
