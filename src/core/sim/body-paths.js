import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationRuntime } from './simulation-runtime.js';
import { subtractPoints } from './geometry.js';

const { asin, min, max, abs, sign, hypot, cos, sin } = Math;
const settings = BODY_DATA.path;
const farthestClearance = max(settings.teamMateClearanceMetres, settings.clearanceMetres), straight = new Map();

/* Where each man has to run at to get to his target without running into somebody on the way. An opponent is passed close
   by, on the side of the ball if he has it; a team-mate gets more room, and gives it to the one with the ball. The stick,
   a trick and a tackle lead where they lead. */
export function aimsRoundBodies(simulation, control) {
  if (!usesCareerGameplayRules(simulation)) return straight;
  const { players, byId } = simulationRuntime(simulation), { ball } = simulation, carrier = byId.get(ball.ownerId ?? ball.carry?.playerId);
  const onPitch = players.filter(player => !player.sentOff), bodies = onPitch.map(bodyOf), aims = new Map();
  for (const player of onPitch) {
    if (player.id === control?.playerId || !choosesHisWay(player, ball)) continue;
    const turn = turnRoundOthers(player, { bodies, goesRound: whomHeGoesRound(simulation, player, carrier), carrier, ball });
    if (turn) aims.set(player, turned(player, turn));
  }
  return aims;
}

/* The one with the ball leaves it to his team-mates to give way. Who presses a man who stands on the ball goes round him
   closer than that already, and two who run shoulder to shoulder look for each other. */
function whomHeGoesRound({ defending }, player, carrier) {
  if (player === carrier) return ({ id, teamId }) => teamId !== player.teamId && id !== defending.shoulderRun?.defenderId;
  const presses = player.motionMode === 'jockey' && carrier && player.teamId !== carrier.teamId && defending.standing?.pressedSinceTick != null;
  return presses || player.id === defending.shoulderRun?.defenderId ? other => other !== carrier : () => true;
}

// Where everybody is and how far he can run while anybody looks ahead: the same for all who look, and they are many.
function bodyOf(player) {
  const { position: { x, y }, velocity } = player;
  return { player, x, y, runs: (abs(velocity.x) + abs(velocity.y)) * settings.lookSeconds };
}

const choosesHisWay = ({ id, duel, motionMode }, { ownerId, carry }) => duel.state !== 'grounded' && !duel.tackle && motionMode !== 'strike' && !(carry?.skill && id === (ownerId ?? carry.playerId));

function turnRoundOthers(player, { bodies, goesRound, carrier, ball }) {
  const way = subtractPoints(player.target, player.position), distance = hypot(way.x, way.y);
  if (distance <= MATCH_SIM_DATA.movement.arrivalRadius) return 0;
  const speed = max(settings.setOffSpeed, hypot(player.velocity.x, player.velocity.y)), going = { x: way.x / distance * speed, y: way.y / distance * speed };
  const { x, y } = player.position, farthest = farthestClearance + (abs(going.x) + abs(going.y)) * settings.lookSeconds + settings.lookMetres;
  let nearest = null;
  // Most of them are nowhere near, which shows without a single root.
  for (const body of bodies) {
    if (max(abs(body.x - x), abs(body.y - y)) > farthest + body.runs || body.player === player || !goesRound(body.player)) continue;
    const meeting = meetingWith(player, body.player, { going, seconds: distance / speed });
    if (meeting && (!nearest || meeting.seconds < nearest.seconds)) nearest = meeting;
  }
  return nearest ? turnAside(player, nearest, { carrier, ball, speed }) : 0;
}

// The next time these two are closest to each other if both go on, and how far to the side of his way the other is then.
function meetingWith(player, other, { going, seconds: arrival }) {
  const away = subtractPoints(other.position, player.position), distance = hypot(away.x, away.y);
  const closing = subtractPoints(going, other.velocity), pace = hypot(closing.x, closing.y), clearance = other.teamId === player.teamId ? settings.teamMateClearanceMetres : settings.clearanceMetres;
  if (!pace || distance > clearance + pace * settings.lookSeconds + settings.lookMetres) return null;
  const direction = { x: closing.x / pace, y: closing.y / pace }, ahead = away.x * direction.x + away.y * direction.y, seconds = ahead / pace;
  if (ahead <= 0 || seconds > settings.lookSeconds || seconds > arrival) return null;
  const side = direction.x * away.y - direction.y * away.x;
  return abs(side) < clearance ? { other, seconds, side, distance, clearance, pace, direction } : null;
}

function turnAside(player, { other, side, distance, clearance, pace, direction }, { carrier, ball, speed }) {
  const needed = asin(min(1, clearance / distance)) - asin(min(1, abs(side) / distance));
  const turn = min(settings.maximumTurn, needed * pace / speed);
  return -turn * (other === carrier && abs(side) < settings.carrierBallSide ? sideAwayFromBall(player, ball, { side, direction }) : sign(side) || 1);
}

function sideAwayFromBall({ position }, ball, { side, direction }) {
  const away = subtractPoints(ball.position, position), ballSide = direction.x * away.y - direction.y * away.x;
  return ballSide > side ? -1 : 1;
}

function turned({ position, target }, angle) {
  const way = subtractPoints(target, position);
  return { x: position.x + way.x * cos(angle) - way.y * sin(angle), y: position.y + way.x * sin(angle) + way.y * cos(angle) };
}
