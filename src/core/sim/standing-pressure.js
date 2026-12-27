import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';
import { holdAgainst } from './body-hold.js';
import { simulationDurationTicks, simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue, pointDistance, projectOntoSegment } from './geometry.js';
import { angleBetween, bearing } from './shielding.js';
import { drawSimulationRandom } from './simulation-runtime.js';

const { abs, sign, hypot, cos, sin, PI } = Math;
const settings = BODY_DATA.standing;
// These have an opponent of their own to look after near their goal.
const STAYS_WITH_HIS_MAN = ['mark', 'rebound'];

/* A man who stands on the ball is not waited for. Tells who takes it to him and which way round: the nearest one goes round
   him to the side the ball is on, the next one comes round the other side, so that he cannot turn away for long. */
export function pressersOfStanding(simulation, victim, manualId) {
  if (!hasStoodOnBall(simulation, victim)) return [];
  const { ball, teams, tick } = simulation, waits = ({ duel }) => Number(duel.nextTackleTick > tick);
  const [first, second] = teams.find(({ id }) => id !== victim.teamId).players.filter(player => canPress(simulation, player))
    .map(player => ({ player, metres: pointDistance(player.position, ball.position) })).filter(({ metres }) => metres <= settings.joinMetres)
    .toSorted((left, right) => left.metres + waits(left.player) * settings.waitsMetres - right.metres - waits(right.player) * settings.waitsMetres).map(({ player }) => player);
  if (!first) return [];
  const helper = second && !STAYS_WITH_HIS_MAN.includes(second.role) ? second : null, way = wayRound(simulation, { victim, first, helper });
  return [{ player: first, leads: true, way }, helper && { player: helper, leads: false, way: -way }].filter(presser => presser && presser.player.id !== manualId);
}

// A man who has just stumbled past the ball leaves it to the next one until he has found his feet.
const canPress = (simulation, player) => player.slot !== 'GK' && simulationPlayerAvailable(player) && !player.duel.unsteady && !wasJustRobbed(simulation, player);

// Whoever has just had the ball taken off him has to find his feet before he can go for it again.
const wasJustRobbed = ({ defending: { lastContact }, time }, { id }) => lastContact?.victimId === id && lastContact.contact === 'ball' && time - lastContact.time < settings.robbedSeconds;

/* Counterclockwise (1) or clockwise (-1). From where he sees the ball he takes the shorter way. From behind the man he goes
   the way his team-mate does not, or tries one side and then the other, to have him turn the wrong way. */
function wayRound(simulation, { victim, first, helper }) {
  const { ball, tick, defending: { standing } } = simulation, at = bearing(victim.position, first.position), open = angleBetween(at, bearing(victim.position, ball.position));
  if (abs(open) < settings.eitherWayRadians) return sign(open) || 1;
  if (helper) return -sign(angleBetween(at, bearing(victim.position, helper.position))) || 1;
  if (!(tick < standing.feintTick)) {
    standing.way = -(standing.way ?? -sign(open));
    standing.feintTick = tick + simulationDurationTicks(settings.feintSeconds + settings.feintVariesSeconds * drawSimulationRandom(simulation));
  }
  return standing.way;
}

// He has hardly moved for a moment with the ball at his feet. Whoever only stops to play it on is left to do so.
function hasStoodOnBall(simulation, victim) {
  const { defending, tick } = simulation, stands = usesCareerGameplayRules(simulation) && victim && hypot(victim.velocity.x, victim.velocity.y) < settings.standsBelowSpeed;
  if (!stands && !wasOnlyPushed(simulation, victim)) { delete defending.standing; return false; }
  if (defending.standing?.playerId !== victim.id) defending.standing = { playerId: victim.id, sinceTick: tick };
  if (stands) defending.standing.stoodTick = tick;
  return tick - defending.standing.sinceTick >= simulationDurationTicks(settings.patienceSeconds);
}

// A push makes him take a step, and a foot has the ball away from his for a moment: neither means that he has played on.
const wasOnlyPushed = ({ defending: { standing }, tick }, victim) => victim && standing?.playerId === victim.id && tick - standing.stoodTick <= simulationDurationTicks(settings.pushedSeconds);

/* Where he goes next: at him until he is near, and then round him a stride at a time, close enough to feel for the ball. The
   one who helps stops where the ball would be turned into his feet. */
export function closeInOnStanding({ ball }, { player, leads, way }, victim) {
  const at = bearing(victim.position, player.position), goal = bearing(victim.position, ball.position) - (leads ? 0 : way * settings.otherSideRadians);
  const left = angleBetween(at, goal), round = sign(left) === way || abs(left) < settings.eitherWayRadians ? left : left + way * 2 * PI;
  const stride = strideRound(player, victim), next = at + clampSimValue(round, -stride, stride), wantedMetres = leads ? settings.leaderMetres : settings.helperMetres, metres = keptMetres(wantedMetres, pointDistance(player.position, victim.position));
  Object.assign(player, { motionMode: 'jockey', facingTarget: victim.position, gait: gaitTowards(victim, player),
    target: insidePitch({ x: victim.position.x + cos(next) * metres, y: victim.position.y + sin(next) * metres }) });
}

// Close to him he takes the short steps with which a man can still change his way.
function gaitTowards(victim, player) {
  const metres = pointDistance(player.position, victim.position);
  return metres > settings.hurriesFromMetres ? 'sprint' : metres > settings.nearMetres ? 'jog' : 'walk';
}

// His own swing carries him outwards on his way round, so he steps in by as much as he has drifted off.
const keptMetres = (wanted, now) => now > settings.hurriesFromMetres ? wanted : Math.max(wanted / 2, 2 * wanted - now);

// A strong man keeps him off with his arm and his back, so that he gets round him more slowly.
const strideRound = (player, victim) => (settings.strideRadians + settings.strideSkillRadians * defendingSkill(player)) * (1 - heldOff(player, victim)) ** settings.heldOff;

// How much better the man on the ball holds his ground than who presses him: 0 when they are as strong as each other.
function heldOff(player, victim) {
  const hold = holdAgainst(player, victim), against = holdAgainst(victim, player);
  return (against - hold) / (against + hold);
}

const { length, width } = MATCH_SIM_DATA.pitch, insidePitch = ({ x, y }) => ({ x: clampSimValue(x, -length / 2, length / 2), y: clampSimValue(y, -width / 2, width / 2) });

/* His foot gets to the ball without the other man's legs. He has to see his moment first: the back of a strong man hides it
   from him longer, and a good defender sees it sooner and dares to put his foot through a narrower gap. */
export function reachesBesideStanding({ ball, defending, tick }, { player }, victim) {
  const { pressedSinceTick } = defending.standing, clumsiness = 1 - defendingSkill(player);
  const looks = settings.looksSeconds + settings.looksCarefulSeconds * clumsiness + settings.looksHeldOffSeconds * heldOff(player, victim);
  if (!(tick - pressedSinceTick >= simulationDurationTicks(looks)) || pointDistance(player.position, ball.position) > settings.pokeMetres) return false;
  const beside = pointDistance(projectOntoSegment(victim.position, player.position, ball.position), victim.position);
  return beside >= MATCH_SIM_DATA.duels.legRadius + settings.legsMetres + settings.carefulMetres * clumsiness;
}

function defendingSkill(player) {
  return (effectiveCareerSkill(player, 'tackling') + effectiveCareerSkill(player, 'positioning')) / (2 * MATCH_SIM_DATA.attributes.maximum);
}
