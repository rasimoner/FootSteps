import { effectiveCareerSkill, effectiveCareerKeeperSkill } from './career-attributes.js';
import { individualTactic } from './individual-tactics.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { predictSimulationBall, simulationBallLandingSeconds } from './ball-physics.js';
import { clampSimValue } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';
import { prepareScorpionKeeper } from './keeper-scorpion.js';
import { simulationInterceptPlan } from './ball-chasing.js';
import { fallAfterSave, isKeeperDown } from './keeper-fall.js';
import { foreseeKeeperMeeting, hasThrownHimself } from './keeper-meeting.js';
import { prepareKeeperStance } from './keeper-stance.js';
import { highBallToTake } from './keeper-high-ball.js';
import { ballToGoFor, placeBeforeLoneAttacker, placeOfLoneAttacker } from './keeper-coming-out.js';

export function simulationPenaltyAreaContains(team, point) {
  const pitch = MATCH_SIM_DATA.pitch;
  const depth = pitch.length / 2 + point.x * team.direction;
  return depth >= 0 && depth <= pitch.penaltyDepth && Math.abs(point.y) <= pitch.penaltyWidth / 2;
}

export function simulationKeeperTarget(simulation, team, keeper) {
  const settings = MATCH_SIM_DATA.goalkeeper, comesOut = usesCareerGameplayRules(simulation);
  const beforeHim = comesOut ? placeBeforeLoneAttacker(simulation, team, keeperOf(team)) : null;
  if (beforeHim) return beforeHim;
  const goalX = -MATCH_SIM_DATA.pitch.length / 2 * team.direction;
  const ball = placeToCover(simulation, team);
  const distance = Math.abs(ball.x - goalX);
  const depth = (comesOut ? null : keeperRushDepth(simulation, team)) ?? normalKeeperDepth({ simulation, team, keeper }, distance);
  const half = MATCH_SIM_DATA.pitch.goalWidth / 2;
  const upper = { x: ball.x - goalX, y: ball.y - half }, lower = { x: ball.x - goalX, y: ball.y + half };
  const upperLength = Math.hypot(upper.x, upper.y) || 1, lowerLength = Math.hypot(lower.x, lower.y) || 1;
  const bisectorX = upper.x / upperLength + lower.x / lowerLength;
  const bisectorY = upper.y / upperLength + lower.y / lowerLength;
  const side = Math.abs(bisectorX) > MATCH_SIM_DATA.clock.epsilon ? Math.abs(depth / bisectorX) * bisectorY : 0;
  const y = clampSimValue(side, -settings.bisectorSideLimit, settings.bisectorSideLimit);
  return { x: goalX + (comesOut ? depthBesidePost(depth, y / side) : depth) * team.direction, y };
}

// A cross is headed where it comes down: whoever followed it through the air would still be at his near post by then.
function placeToCover(simulation, { id }) {
  const { ball } = simulation;
  if (!usesCareerGameplayRules(simulation) || !ball.flight?.cross || ball.flight.teamId === id) return ball.position;
  return predictSimulationBall(ball, simulationBallLandingSeconds(ball)).position;
}

// He goes no further to the side than his post. With the ball near his line he stays between it and the goal by going back towards his own.
const depthBesidePost = (depth, shareOfWay) => shareOfWay < 1 ? Math.max(SAVES.angle.nearPostMetres, depth * shareOfWay) : depth;

function normalKeeperDepth({ simulation, team, keeper }, distance) {
  const settings = MATCH_SIM_DATA.goalkeeper;
  const defending = simulation.ball.teamId !== team.id;
  const actor = defending ? null : keeper ?? team.players.find(player => player.slot === 'GK');
  const bonus = actor?.instruction === 'sweeper' ? individualTactic(actor).keeperDepth : 0;
  const depth = clampSimValue(settings.minimumDepth + distance * settings.distanceDepthFactor, settings.minimumDepth, settings.maximumDepth);
  return Math.min(depth + bonus, settings.maximumDepth + bonus);
}

export function keeperRushDepth(simulation, team) {
  const ball = simulation.ball, settings = MATCH_SIM_DATA.goalkeeper;
  const attacker = simulationRuntime(simulation).byId.get(ball.ownerId ?? ball.carry?.playerId);
  if (!attacker || attacker.teamId === team.id || ball.shot) return null;
  const distance = MATCH_SIM_DATA.pitch.length / 2 + ball.position.x * team.direction;
  if (distance > settings.rushDistance || Math.abs(ball.position.y) > MATCH_SIM_DATA.pitch.goalAreaWidth / 2) return null;
  const covering = team.players.some(player => player.slot !== 'GK' && !player.sentOff && player.position.x * team.direction < ball.position.x * team.direction && Math.abs(player.position.y - ball.position.y) < MATCH_SIM_DATA.ball.controlRadius * 2);
  if (covering) return null;
  const keeper = team.players.find(player => player.slot === 'GK');
  const skill = (effectiveCareerKeeperSkill(keeper, 'oneOnOne') + effectiveCareerSkill(keeper, 'positioning')) / (2 * MATCH_SIM_DATA.attributes.maximum);
  return Math.min(settings.rushDepth, Math.max(settings.minimumDepth, distance - settings.rushBallOffset)) * (1 - settings.rushSkillWeight + skill * settings.rushSkillWeight);
}

export function prepareSimulationKeepers(simulation) {
  for (const team of simulation.teams) prepareTeamKeeper(simulation, team);
}

function prepareTeamKeeper(simulation, team) {
  const keeper = team.players.find(player => player.slot === 'GK');
  if (!keeper || isBusyWithBall(simulation, keeper)) return;
  if (isKeeperDown(keeper)) { faceShotFromGround(simulation, keeper); return; }
  if (prepareScorpionKeeper(simulation, keeper) || keeper.duel.state === 'grounded' && keeper.keeper.mode === 'scorpion') return;
  if (goesForFreeBall(simulation, team, keeper)) { keeper.keeper.setSeconds = 0; keeper.keeper.mode = 'rush'; return; }
  keeper.role = 'keeper';
  if (isFacingShot(simulation, keeper)) { prepareKeeperReaction(simulation, keeper); return; }
  keeper.target = simulationKeeperTarget(simulation, team, keeper);
  keeper.gait = 'sprint';
  prepareKeeperStance(simulation, { team, keeper, isRushing: isComingOut(simulation, team) });
}

const keeperOf = ({ players }) => players.find(({ slot }) => slot === 'GK');

function isComingOut(simulation, team) {
  return usesCareerGameplayRules(simulation) ? placeOfLoneAttacker(simulation, team) != null : keeperRushDepth(simulation, team) !== null;
}

/* In a career match he goes for a ball that is his to take and for no other, however near to him it is. */
function goesForFreeBall(simulation, team, keeper) {
  if (!usesCareerGameplayRules(simulation) || ['restart', 'receive'].includes(keeper.role)) return keeperFollowsFreeBall(simulation, keeper);
  const target = highBallToTake(simulation, team, keeper) ?? ballToGoFor(simulation, team, keeper);
  if (target) Object.assign(keeper, { role: 'recover', target, gait: 'sprint' });
  return target != null;
}

const isBusyWithBall = (simulation, keeper) => holdKeeperDeliveryStance(simulation, keeper) || keeperUnavailableForPositioning(simulation, keeper);

function faceShotFromGround(simulation, keeper) {
  if (isFacingShot(simulation, keeper) && !hasThrownHimself(simulation)) foreseeKeeperMeeting(simulation, keeper);
}

/* A shot that somebody else has stopped, or the whistle: a keeper who was already on his way comes down all the same, and one who was not
   stays where he is. It has to be settled at once, or he would throw himself at nothing when the match goes on. */
export function settleStoppedShots(simulation) {
  const keepers = simulation.teams.flatMap(({ players }) => players).filter(({ keeper }) => keeper?.shotIndex != null);
  for (const keeper of keepers.filter(keeper => !isFacingShot(simulation, keeper))) finishStoppedDive(simulation, keeper);
}

function finishStoppedDive(simulation, keeper) {
  const record = simulation.events[keeper.keeper.shotIndex]?.keeper, meeting = record?.meeting;
  keeper.keeper.shotIndex = null;
  if (!meeting || meeting.upAt || record.contact) return;
  if (meeting.startsAt > simulation.time) delete record.meeting;
  else fallAfterSave(simulation, keeper, { meeting, mood: 'live' });
}

const isFacingShot = ({ ball }, { keeper }) => keeper.shotIndex === ball.shot?.eventIndex && keeperShotActive(ball);

// Team positioning runs first; it must not overwrite the planted stance of a punt or a throw.
function holdKeeperDeliveryStance(simulation, keeper) {
  if (!hasDeliveryStance(simulation, keeper)) return false;
  keeper.target = { ...keeper.position };
  return true;
}

export function hasDeliveryStance(simulation, keeper) {
  const { keeperPunt, keeperThrow } = simulation.ball;
  if ((keeperPunt ?? keeperThrow)?.keeperId === keeper.id) return true;
  const until = keeper.keeper.puntRecoveryUntilTick;
  if (until == null) return false;
  if (simulation.tick <= until && !simulation.ball.shot) return true;
  delete keeper.keeper.puntRecoveryUntilTick;
  return false;
}

function keeperUnavailableForPositioning(simulation, keeper) {
  return keeper.sentOff || simulation.ball.ownerId === keeper.id || simulation.ball.carry?.playerId === keeper.id;
}

function keeperFollowsFreeBall(simulation, keeper) {
  const ball = simulation.ball;
  if (ball.ownerId != null || ball.carry || keeperShotActive(ball)) return false;
  if (!['restart', 'recover', 'receive', 'intercept'].includes(keeper.role)) return false;
  return !ball.flight?.cross || simulationInterceptPlan(keeper, ball).reachable;
}

// On a long ball the keeper can use the flight time to recover towards the goal line.
function reactionDepth(simulation, keeper) {
  const range = simulation.shooting.option?.range;
  if (!range) return keeper.position.x;
  const start = keeper.keeper.launchPosition.x;
  const line = Math.sign(start) * (MATCH_SIM_DATA.pitch.length / 2 - range.lineDepth);
  return start + (line - start) * range.weight;
}

function prepareKeeperReaction(simulation, keeper) {
  const state = keeper.keeper;
  foreseeKeeperMeeting(simulation, keeper);
  if (simulation.time < state.reactionAt) { keeper.target = { ...keeper.position }; state.mode = 'reacting'; return; }
  keeper.target = { x: reactionDepth(simulation, keeper), y: clampSimValue(state.target.y, -MATCH_SIM_DATA.pitch.width / 2, MATCH_SIM_DATA.pitch.width / 2) };
  keeper.gait = 'sprint';
  state.mode = Math.abs(state.target.y - keeper.position.y) > MATCH_SIM_DATA.goalkeeper.stepReach ? 'dive' : 'step';
}

function keeperShotActive(ball) {
  return ball.shot && !ball.shot.saved && !ball.shot.rebound;
}
