import MATCH_SIM_DATA from '../../data/match-sim.json';
import SKILL_DATA from '../../data/match-sim-skills.json';
import { simulationInterceptTarget } from './ball-chasing.js';
import { goForBall } from './ball-taking.js';
import { carrySkillPattern, simulationCarrySkillData } from './carry-skill-data.js';
import { effectiveCareerSkill } from './career-attributes.js';
import { isOnHisFeet, simulationDurationTicks } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { pointDistance, subtractPoints } from './geometry.js';
import { simulationRuntime } from './simulation-runtime.js';
import { loseBalance } from './unsteady.js';

const { feint: settings } = SKILL_DATA, { clock: { stepSeconds, epsilon }, attributes: { maximum } } = MATCH_SIM_DATA;
const unit = way => ({ x: Math.cos(way), y: Math.sin(way) });

/* The moment of a move at which the defender has to make up his mind. In time, he puts his weight on the wrong foot and for a moment
   cannot follow. Too late, he is on top of the ball and has it; too soon, he has seen through it when the ball is played (`readsMove`). */
export function sellFeint(simulation, owner, { skill, pattern }) {
  if (!pattern.fools || !usesCareerGameplayRules(simulation) || !isNow(simulation, skill.startedAt + pattern.fools.at)) return;
  const defender = simulationRuntime(simulation).byId.get(skill.defenderId);
  if (!defender || !isOnHisFeet(defender)) return;
  const gap = pointDistance(defender.position, simulation.ball.position), { nearest } = pattern.fools;
  if (gap < nearest) leaveBallTo(simulation, defender, owner);
  else if (gap <= farthestFrom(simulation, { owner, defender, skill, fools: pattern.fools })) sendWrongWay(simulation, defender, skill);
}

// Whether the moment can still come when he begins the move now and the two of them go on as they do.
export function comesInTime(simulation, { owner, defender, kind }) {
  const { fools } = simulationCarrySkillData(kind), { ball: { position }, time } = simulation;
  if (!fools || !usesCareerGameplayRules(simulation)) return true;
  const closing = subtractPoints(defender.velocity, owner.velocity), gap = pointDistance({ x: defender.position.x + closing.x * fools.at, y: defender.position.y + closing.y * fools.at }, position);
  return gap >= fools.nearest && gap <= farthestFrom(simulation, { owner, defender, skill: { kind, startedAt: time }, fools });
}

// A foot he had already put out for the ball comes down where the ball is not.
function sendWrongWay(simulation, defender, { heading, side }) {
  defender.duel.tackle = null;
  loseBalance(simulation, defender, { kind: 'wrongFooted', thrown: unit(heading - side * Math.PI / 2) });
}

const isNow = ({ time }, moment) => Math.abs(time - moment) < stepSeconds / 2;

/* The better he is, and the worse the other one reads him, the sooner he may begin. Who has had the same move done to him before by the
   same man waits for it: every time he has to come closer. */
function farthestFrom({ events }, { owner, defender, skill, fools }) {
  const seen = events.filter(({ type, kind, fromId, toId, observed, time }) => type === 'skill' && !observed && time < skill.startedAt && kind === skill.kind && fromId === owner.id && toId === defender.id).length;
  return fools.farthest + (craftOf(owner) - readingOf(defender)) * settings.craftMetres - seen * settings.seenMetres;
}

const craftOf = player => (effectiveCareerSkill(player, 'dribbling') + effectiveCareerSkill(player, 'technique')) / (2 * maximum);
const readingOf = player => (effectiveCareerSkill(player, 'positioning') + player.attributes.reactions) / (2 * maximum);

// His foot is on its way round the ball: nobody holds it, and the other one has only to put his boot in.
function leaveBallTo(simulation, defender, owner) {
  const { ball } = simulation;
  Object.assign(ball, { ownerId: null, excludedId: owner.id, controlAfterTick: simulation.tick + simulationDurationTicks(settings.lateSeconds) });
  ball.carry.skill = null;
  goForBall(simulation, defender);
}

// The way a man goes who has not fallen for the move: where he can meet the ball on the way it is played. Null for everybody else.
export function readsMove(simulation, defender) {
  const { ball, time } = simulation, skill = ball.carry?.skill, pattern = skill?.onTheRun && carrySkillPattern(skill);
  if (!pattern?.fools || skill.defenderId !== defender.id || !isOnHisFeet(defender) || time < skill.startedAt + pattern.fools.at + epsilon) return null;
  return simulationInterceptTarget(defender, skill.phase >= pattern.contacts.length ? ball : ballAsPlayed(simulation, { skill, contact: pattern.contacts[skill.phase] }));
}

function ballAsPlayed(simulation, { skill, contact }) {
  const { ball } = simulation, { velocity } = simulationRuntime(simulation).byId.get(ball.carry.playerId), way = unit(skill.heading + contact.angle * skill.side), pace = Math.hypot(velocity.x, velocity.y) + contact.gains;
  return { ...ball, velocity: { x: way.x * pace, y: way.y * pace } };
}

// The man a standing move is done to goes for the ball when it is played; one on the run he has cut off already, if he has read it.
export function answerMove(simulation, { defenderId, onTheRun }) {
  if (onTheRun) return;
  const defender = simulationRuntime(simulation).byId.get(defenderId);
  if (usesCareerGameplayRules(simulation) && defender && isOnHisFeet(defender) && pointDistance(defender.position, simulation.ball.position) <= settings.goesForMetres) goForBall(simulation, defender);
}

// Whoever has fallen for it goes on the way he was sent until he has his balance back.
export function followsFeint({ duel: { unsteady }, position }) {
  return unsteady?.kind === 'wrongFooted' ? { x: position.x + unsteady.x * settings.sentMetres, y: position.y + unsteady.y * settings.sentMetres } : null;
}
