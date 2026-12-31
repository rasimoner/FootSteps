import AERIAL from '../../data/aerial-play.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { movesFor } from '../players/move-eligibility.js';
import { emitSimulationEvent } from './ball-events.js';
import { isAnybodysBall } from './ball-in-the-air.js';
import { predictSimulationBall } from './ball-physics.js';
import { effectiveCareerSkill } from './career-attributes.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { pointDistance, subtractPoints } from './geometry.js';
import { beginLeap, followLeap } from './leap.js';
import { airRequestOf, isSteeredMan } from './steered-man.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';

const { acrobatics } = AERIAL, { stepSeconds: STEP } = MATCH_SIM_DATA.clock, KINDS = Object.keys(acrobatics.kinds), HALF_LENGTH = MATCH_SIM_DATA.pitch.length / 2;
const { leastTechnique, dares, misses, lookSeconds } = acrobatics, { stepsMetres: askedSteps, bicycleTurnDegrees, turnsIntoRiseSeconds, changesMindSeconds } = AERIAL.asked.acrobatic;

/* A bicycle kick with the goal at his back, a volley lying sideways in the air, a header with a dive: only who has the technique for it tries one, and
   seldom, unless he is right under the ball with nobody near him. */
export function prepareAcrobatics(simulation) {
  if (!usesCareerGameplayRules(simulation) || !isAnybodysBall(simulation)) return;
  for (const player of simulationRuntime(simulation).players) {
    if (isSteeredMan(simulation, player)) { doAsAsked(simulation, player); continue; }
    if (!canTry(simulation, player)) continue;
    const chance = acrobaticChance(simulation, player);
    if (chance && daresIt(simulation, player, chance)) { beginAcrobatic(simulation, player, chance); return; }
  }
}

/* The man whom the player plays does it when he is told to with two quick taps, as soon as the ball and the way he stands allow one, and not otherwise. A
   third tap takes it back until he has left the ground. The second tap finds him going up for a header already: he may still make it something else. */
function doAsAsked(simulation, player) {
  const { leap } = player.duel, isAsked = airRequestOf(simulation, player)?.taps === 2;
  if (leap?.kind) { if (!isAsked && simulation.time - STEP < leap.takeoffAt) delete player.duel.leap; return; }
  const chance = isAsked && canTry(simulation, player, changesMindSeconds) ? acrobaticChance(simulation, player, { settingsOf: asAsked }) : null;
  if (chance) beginAcrobatic(simulation, player, chance);
}

// Told to do it he makes do with less time, takes a longer step for it and need not have his back quite to the goal.
const asAsked = settings => ({ ...settings, leadSeconds: { ...settings.leadSeconds, least: settings.riseSeconds }, stepsMetres: Math.max(settings.stepsMetres, askedSteps), mostTurn: bicycleTurnDegrees * Math.PI / 180, turnsIntoRiseSeconds });

// Whoever has bent his knees for a header may still think better of it, but not once he has left the ground.
export function canTry({ ball, tick, time }, player, changesMind = 0) {
  return player.slot !== 'GK' && pointDistance(player.position, ball.position) <= acrobatics.nearMetres && simulationPlayerAvailable(player) && !isOffTheGround(player, time - STEP - changesMind)
    && !player.duel.unsteady && !player.duel.tackle && (ball.excludedId !== player.id || tick >= ball.controlAfterTick) && isSkilled(player);
}

const isOffTheGround = ({ duel: { leap } }, now) => !!leap && (!!leap.kind || now >= leap.takeoffAt);

const isSkilled = player => player.attributes.technique >= leastTechnique || movesFor(name => player.attributes[name] ?? 0, player.slot).moves.includes('bicycle');

/* The first kind that the ball, the goal and the way he stands and runs allow, with the moment and the place he meets it; null when there is none. */
export function acrobaticChance(simulation, player, { kinds = KINDS, settingsOf = settings => settings } = {}) {
  const goal = { x: simulation.teams.find(({ id }) => id === player.teamId).direction * HALF_LENGTH, y: 0 };
  for (const kind of kinds) {
    const settings = settingsOf(acrobatics.kinds[kind]);
    if (pointDistance(player.position, goal) > settings.goalMetres) continue;
    const met = meetingFor(simulation.ball, player, { kind, goal, settings });
    if (met) return { kind, goal, ...met };
  }
  return null;
}

function meetingFor(ball, player, { kind, settings, goal }) {
  for (let seconds = settings.leadSeconds.least; seconds <= settings.leadSeconds.most; seconds += lookSeconds) {
    const { position, height, velocity, verticalVelocity } = predictSimulationBall(ball, seconds), isInReach = height >= settings.heights.lowest && height <= settings.heights.highest;
    if (!isInReach || !SUITS[kind](player, { seconds, place: position, velocity, verticalVelocity, goal, settings })) continue;
    const face = FACES[kind]({ place: position, velocity, goal }), stand = standFor(position, face, settings);
    if (pointDistance(afterRun(player, seconds), stand) <= settings.stepsMetres) return { seconds, place: position, height, face };
  }
  return null;
}

const afterRun = ({ position, velocity }, seconds) => ({ x: position.x + velocity.x * seconds, y: position.y + velocity.y * seconds });
// For a bicycle kick he is on the far side of the ball: it is over his head when he lies back.
const standFor = (place, face, { standsOffMetres }) => towards(place, face, -standsOffMetres);

function towards(from, to, metres) {
  const way = subtractPoints(to, from), length = Math.hypot(way.x, way.y) || 1;
  return { x: from.x + way.x / length * metres, y: from.y + way.y / length * metres };
}

function cosineBetween(left, right) {
  return (left.x * right.x + left.y * right.y) / ((Math.hypot(left.x, left.y) || 1) * (Math.hypot(right.x, right.y) || 1));
}

const looks = ({ heading }) => ({ x: Math.cos(heading), y: Math.sin(heading) });

/* How he has to stand to the goal and to the ball for each of them, or how far he may still have to turn his back to the goal before he leaves the
   ground. */
const SUITS = {
  bicycle: (player, { goal, verticalVelocity, seconds, settings }) => verticalVelocity < 0 && Math.acos(-cosineBetween(looks(player), subtractPoints(goal, player.position))) <= turnUntilThen(settings, seconds),
  scissorVolley: (player, { velocity, goal, place, settings }) => Math.hypot(player.velocity.x, player.velocity.y) <= settings.mostSpeed && Math.abs(cosineBetween(velocity, subtractPoints(goal, place))) <= settings.goalCosine && cosineBetween(looks(player), velocity) <= settings.ballCosine,
  divingHeader: (player, { goal, place, settings }) => cosineBetween(player.velocity, subtractPoints(goal, player.position)) >= settings.goalCosine && Math.hypot(player.velocity.x, player.velocity.y) >= settings.leastSpeed
    && cosineBetween(subtractPoints(place, player.position), player.velocity) >= settings.goalCosine,
};

const turnUntilThen = ({ mostTurn = Math.PI, turnsPerSecond, riseSeconds, turnsIntoRiseSeconds = 0 }, seconds) => Math.min(mostTurn, turnsPerSecond * (seconds - riseSeconds + turnsIntoRiseSeconds));

// What he turns to for it: his back to the goal, his chest to where the ball comes from, or his face to the goal.
const FACES = {
  bicycle: ({ place, goal }) => towards(place, goal, -acrobatics.faceMetres),
  scissorVolley: ({ place, velocity }) => ({ x: place.x - velocity.x, y: place.y - velocity.y }),
  divingHeader: ({ goal }) => goal,
};

// Somebody else is up for it already and has it first.
const isHeadedBefore = (simulation, player, seconds) => simulationRuntime(simulation).players.some(other => other.id !== player.id && other.duel.leap && other.duel.leap.contactAt <= simulation.time - STEP + seconds);

function daresIt(simulation, player, { kind, place, seconds }) {
  if (isHeadedBefore(simulation, player, seconds)) return false;
  const rivals = simulationRuntime(simulation).players.filter(rival => rival.teamId !== player.teamId && simulationPlayerAvailable(rival));
  const room = Math.min(...rivals.map(({ position }) => pointDistance(position, place)));
  if (room < dares.leastRoom) return false;
  const isRightThere = kind === 'bicycle' && room >= dares.alone.room && Math.hypot(player.velocity.x, player.velocity.y) <= dares.alone.speed;
  return isRightThere || drawSimulationRandom(simulation) < dares.share[kind];
}

/* From here on he is in the air for it, and comes down on his back or his chest whether he has hit it or not. Whether he is going to miss it is known
   with the take-off. */
export function beginAcrobatic(simulation, player, { kind, seconds, place, height, face }) {
  const now = simulation.time - STEP, { riseSeconds, fallSeconds, standsOffMetres } = acrobatics.kinds[kind], contactAt = now + seconds;
  beginLeap(player, { kind, contactAt, place, height, face, standsOffMetres, takeoffAt: contactAt - riseSeconds, landsAt: contactAt + fallSeconds, isLost: drawSimulationRandom(simulation) < missShare(player, kind) });
  emitSimulationEvent(simulation, { type: kind === 'bicycle' ? 'bicyclePreparation' : 'acrobaticPreparation', kind, time: now, fromId: player.id, teamId: player.teamId, fromPos: { ...place }, height,
    technique: { contactTime: contactAt, flightIndex: simulation.ball.flight?.eventIndex ?? null, half: simulation.match.half } });
  followLeap(player, now);
}

const missShare = (player, kind) => misses[kind] * (1 - misses.skillShare * effectiveCareerSkill(player, 'technique') / MATCH_SIM_DATA.attributes.maximum);
