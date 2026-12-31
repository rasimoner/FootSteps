import MATCH_SIM_DATA from '../../data/match-sim.json';
import DEFENCE_DATA from '../../data/match-sim-team-defence.json';
import { simulationOpponentArrival } from './player-arrival.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { pointDistance } from './geometry.js';
import { effectiveCareerSkill } from './career-attributes.js';
import { backLineMetres } from './back-line.js';
import { leavesBallToReceiver, simulationInterceptPlan } from './ball-chasing.js';
import { goalSideOf, metresFromOwnGoal } from './own-goal.js';
import { simulationRuntime } from './simulation-runtime.js';
import { activeStrike } from './strike-process.js';

const settings = DEFENCE_DATA.press;

/* Who of a team can stand in the way of the man with the ball the soonest, the best one first, with the place where he meets him.
   Whoever has been run past is nearer to the ball than the man in front of it and still not the one to go. A man of the back line
   leaves it for a ball that has come up to it, not for one far ahead. A ball that comes past within reach of somebody's foot is his. */
export function pressingOrder(simulation, team, { candidates = outfieldOf(team), lineMetres, threat = threatOf(simulation) }) {
  const looks = looksAhead(threat, team);
  return candidates.filter(simulationPlayerAvailable).map(player => ({ player, ...(isAtBall(simulation, player) ? { place: threat.position, seconds: 0 } : meetingWith(player, looks)) }))
    .map(option => ({ ...option, cost: option.seconds + reluctance(option, { team, lineMetres }) })).toSorted((left, right) => left.cost - right.cost);
}

const isAtBall = ({ ball }, { position }) => pointDistance(position, ball.position) <= settings.withinReachMetres;

/* The man the player gets when he asks for another one: whoever takes the ball off its way, or is the first at one that nobody has,
   and else whoever stands in the way of the man on the ball the soonest. The one he `keeps` is changed only for somebody who is that many
   `seconds` sooner. */
export function bestDefender(simulation, team, { candidates, keeps, seconds = 0 }) {
  const least = options => options.map(option => ({ ...option, cost: option.cost - (option.player.id === keeps ? seconds : 0) })).toSorted((left, right) => left.cost - right.cost)[0]?.player;
  return least(firstAtFreeBall(simulation, candidates)) ?? least(pressingOrder(simulation, team, { candidates, lineMetres: backLineMetres(simulation, team) }));
}

function firstAtFreeBall(simulation, candidates) {
  const { ball } = simulation, receiver = simulationRuntime(simulation).byId.get(ball.flight?.toId);
  if (ball.ownerId != null || ball.carry || ball.heldBy != null) return [];
  return candidates.filter(player => simulationPlayerAvailable(player) && !leavesBallToReceiver(simulation, player, receiver))
    .map(player => ({ player, plan: simulationInterceptPlan(player, ball) })).filter(({ plan }) => plan.reachable).map(({ player, plan }) => ({ player, cost: plan.seconds }));
}

const outfieldOf = ({ players }) => players.filter(({ slot }) => slot !== 'GK');

/* Where he runs to: partly to where he will meet him, and partly to where the man is now, for nobody sees all of that beforehand. The better
   he reads the game, the less of a chance a runner has to be past him by then. */
export function pressingTarget(player, { place, threat }) {
  const skill = effectiveCareerSkill(player, 'positioning') / MATCH_SIM_DATA.attributes.maximum, share = settings.foreseesLeastShare + settings.foreseesSkillShare * skill;
  const now = threat.position, away = pointDistance(player.position, now) || 1, short = Math.min(1, (threat.isReceiver ? settings.receiverStandOffMetres : MATCH_SIM_DATA.roles.holderStandOffDistance) / away);
  const beside = { x: now.x + (player.position.x - now.x) * short, y: now.y + (player.position.y - now.y) * short };
  return { x: beside.x + (place.x - beside.x) * share, y: beside.y + (place.y - beside.y) * share };
}

// The man on the ball, the one it is on its way to, or else the ball itself.
export function threatOf(simulation) {
  const { ball } = simulation, { byId } = simulationRuntime(simulation), carrier = byId.get(ball.ownerId ?? ball.carry?.playerId);
  if (carrier) return carrier;
  return { position: ball.flight?.target ?? ball.position, velocity: { x: 0, y: 0 } };
}

/* The same as one sees it who reads the game: once a leg swings for a pass, the man it is meant for. Whoever goes there while the ball is on its way
   is beside him when it comes. */
export function foreseenThreat(simulation) {
  const { ownerId, carry, flight } = simulation.ball, target = passUnderFoot(simulation)?.target ?? (ownerId == null && !carry ? flight?.target : null);
  return target ? { position: target, velocity: { x: 0, y: 0 }, isReceiver: true, isUnderFoot: ownerId != null } : threatOf(simulation);
}

function passUnderFoot({ ball, time }) {
  const strike = activeStrike(ball);
  return strike?.action === 'pass' && strike.contactAt != null && strike.contactAt - time <= settings.readsStrikeSeconds ? strike : null;
}

// Where somebody stands in the way of that man, moment after moment: the same for whoever asks.
function looksAhead({ position, velocity }, team) {
  const looks = [];
  for (let seconds = 0; seconds <= settings.looksAheadSeconds; seconds += settings.looksEverySeconds) {
    looks.push({ seconds, place: goalSideOf({ x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds }, settings.goalSideMetres, team) });
  }
  return looks;
}

/* The first moment at which he can be in the way of the man before that one gets there. Whoever runs after him and is no faster never is, and counts
   as later than anybody in front of him. */
function meetingWith(player, looks) {
  let arrival;
  for (const { seconds, place } of looks) {
    arrival = simulationOpponentArrival(player, place);
    if (arrival <= seconds) return { place, seconds };
  }
  return { place: looks.at(-1).place, seconds: arrival + settings.neverMeetsSeconds };
}

// He would rather stay in the line, but not when only somebody who has been run past could go instead of him.
function reluctance({ player, place }, { team, lineMetres }) {
  const leaves = player.line === 'defence' ? Math.max(0, metresFromOwnGoal(place, team) - lineMetres - settings.leavesLineMetres) : 0;
  return Math.min(leaves * settings.leavesLineSecondsAMetre, settings.leavesLineMostSeconds) - (player.role === 'press' ? settings.keepsAtItSeconds : 0);
}

// A pass that is being struck everybody sees at once.
const seesPassStruck = ({ tick, ball: { flight } }, threat) => threat.isUnderFoot || flight?.launchTick >= tick - 1;

// The man who comes right at him he does not have to think about either.
const isRunAt = ({ position }, threat) => pointDistance(position, threat.position) <= settings.seesAtOnceMetres && closingSpeed(threat, position) >= settings.comesAtHimSpeed;

// Whether anybody of a team may have to go for the ball before his next decision is due.
export function hasToReact(simulation, { players }, threat) {
  return seesPassStruck(simulation, threat) || players.some(player => isRunAt(player, threat));
}

// Somebody else sees a moment later that it is his turn; whoever presses or runs for the ball already keeps at it.
export const canPressNow = (simulation, player, threat) => player.role === 'press' || runsForBall(player.role) || player.nextDecisionTick <= simulation.tick
  || seesPassStruck(simulation, threat) || isRunAt(player, threat);
export const runsForBall = role => role === 'intercept' || role === 'recover';

// The man the player steers does as he likes: he is the one who presses only while he is at the ball or runs at it.
export function pressesOnHisOwn(player, { position }) {
  if (pointDistance(player.position, position) <= settings.steeredWithinMetres) return true;
  return closingSpeed(player, position) >= settings.steeredClosingSpeed;
}

// How fast somebody gets nearer to a place.
function closingSpeed({ position, velocity }, place) {
  const x = place.x - position.x, y = place.y - position.y;
  return (x * velocity.x + y * velocity.y) / (Math.hypot(x, y) || 1);
}
