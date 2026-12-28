import SKILL_DATA from '../../data/match-sim-skills.json';
import { paceToRoll } from './ball-rolling.js';
import { simulationInterceptTarget } from './ball-chasing.js';
import { startCarry } from './dribbling.js';
import { fitCarryTarget } from './dribble-evaluation.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { sellFeint } from './feints.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue, pointDistance, subtractPoints } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';

const { running } = SKILL_DATA, { atan2, asin, cos, sin, hypot, abs, min, sign } = Math;
const wrap = angle => atan2(sin(angle), cos(angle));
const paceOf = ({ velocity }) => hypot(velocity.x, velocity.y);
const wayTo = (from, to) => atan2(to.y - from.y, to.x - from.x);

export const isRunning = (simulation, player) => usesCareerGameplayRules(simulation) && paceOf(player) >= running.fromSpeed;

/* One of his moves at the man he runs at, without stopping first. The stick says past which side of him; at rest, or straight on, he goes
   where that man is not. */
export function beginRunningMove(simulation, owner, { kind, stick }) {
  const { ball, time } = simulation, heading = atan2(owner.velocity.y, owner.velocity.x), defender = running.moves[kind] && defenderAhead(simulation, owner, { heading, noticeMetres: running.moves[kind].noticeMetres ?? running.noticeMetres });
  if (!defender) return false;
  if (!ball.carry) startCarry(simulation, owner);
  ball.carry.skill = { kind, onTheRun: true, defenderId: defender.id, startedAt: time, heading, side: chosenSide({ stick, heading }) || awayFrom(owner, defender, heading), phase: 0, position: { ...ball.position }, lastTouch: null };
  simulation.ownerDecision.selected = 'dribble';
  return true;
}

function defenderAhead(simulation, owner, { heading, noticeMetres }) {
  const opponents = simulation.teams.find(({ id }) => id !== owner.teamId).players.filter(simulationPlayerAvailable);
  const near = opponents.map(player => ({ player, gap: pointDistance(player.position, owner.position), aside: abs(wrap(wayTo(owner.position, player.position) - heading)) }))
    .filter(({ gap, aside }) => gap <= noticeMetres && aside <= running.aheadRadians);
  return near.reduce((nearest, next) => next.gap < (nearest?.gap ?? Infinity) ? next : nearest, null)?.player ?? null;
}

function chosenSide({ stick, heading }) {
  const aside = stick?.strength ? wrap(atan2(stick.y, stick.x) - heading) : 0;
  return abs(aside) >= running.sideRadians ? sign(aside) : 0;
}

// Whoever moves across is already on his way to the wrong side.
const awayFrom = ({ position }, defender, heading) => wrap(wayTo(position, soonAt(defender)) - heading) >= 0 ? -1 : 1;
const soonAt = ({ position, velocity }) => ({ x: position.x + velocity.x * running.foreseenSeconds, y: position.y + velocity.y * running.foreseenSeconds });

/* He runs on through it: up to the last touch the way he has played the ball so far, then after the ball, until he has it again. */
export function prepareRunningMove(simulation, owner) {
  const { ball, time } = simulation, { skill } = ball.carry, pattern = running.moves[skill.kind], elapsed = time - skill.startedAt;
  const isPlayed = skill.phase >= pattern.contacts.length;
  if (elapsed >= pattern.duration || isPlayed && ball.ownerId === owner.id) { ball.carry.skill = null; return false; }
  sellFeint(simulation, owner, { skill, pattern });
  if (!ball.carry.skill) return false;
  Object.assign(owner, { role: 'holder', ...isPlayed ? wayOut(owner, ball) : runOn(owner, { way: wayOfTouch(skill, pattern.contacts[skill.phase - 1]), gait: pattern.gait }) });
  return true;
}

/* He pushes himself off after the ball with the foot he stands on, as in any sharp turn, and does not slow down to meet it. Under one
   that flies over them he keeps his pace. */
function wayOut(owner, ball) {
  const flies = ball.height > 0, way = flies ? atan2(ball.velocity.y, ball.velocity.x) : wayTo(owner.position, simulationInterceptTarget(owner, ball));
  return runOn(owner, { way, gait: flies ? 'run' : 'sprint' });
}

function runOn(owner, { way, gait }) {
  const turns = abs(wrap(way - atan2(owner.velocity.y, owner.velocity.x))) > running.pushesOffRadians;
  return { target: aheadOf(owner, way), gait, motionMode: turns ? 'sharpTurn' : 'dribble' };
}

const aheadOf = ({ position }, way) => fitCarryTarget({ x: position.x + cos(way) * SKILL_DATA.exitDistance, y: position.y + sin(way) * SKILL_DATA.exitDistance });

const wayOfTouch = ({ heading, side }, contact) => heading + (contact?.angle ?? 0) * side;

// How the ball leaves his foot: a little faster than he runs himself.
export function runningTouch(simulation, { skill, contact }) {
  const { seconds } = contact, owner = simulationRuntime(simulation).byId.get(simulation.ball.carry.playerId), past = contact.besideMetres && wayPast(simulation, { skill, contact });
  if (past) return { ...past, duration: seconds, height: 0, verticalVelocity: 0 };
  const speed = Math.max(paceOf(owner), running.leastPace) + contact.gains;
  return { angle: wayOfTouch(skill, contact), distance: speed * seconds, duration: seconds, speed, height: simulation.ball.height, verticalVelocity: contact.verticalVelocity ?? 0 };
}

// So far beside that man that no leg of his gets there, and so far behind him that he has to turn for it first.
function wayPast({ ball, teams }, { skill, contact: { besideMetres, beyondMetres, widestRadians, seconds } }) {
  const defender = teams.flatMap(({ players }) => players).find(({ id }) => id === skill.defenderId), { x, y } = subtractPoints(soonAt(defender), ball.position), gap = hypot(x, y);
  const angle = clampSimValue(wrap(atan2(y, x) - skill.heading) + skill.side * asin(min(1, besideMetres / gap)), -widestRadians, widestRadians), distance = gap + beyondMetres;
  return { angle: skill.heading + angle, distance, speed: paceToRoll(distance, seconds) };
}
