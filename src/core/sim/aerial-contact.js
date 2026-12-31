import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import RESTART_DATA from '../../data/match-sim-restarts.json';
import AERIAL from '../../data/aerial-play.json';
import { recoverBicyclePlayer } from './bicycle.js';
import { chooseSimulationAerial, isPlayedAsItComes } from './aerial-choice.js';
import { emitSimulationEvent, settleSimulationPass } from './ball-events.js';
import { releaseOpenPlayShot } from './shot-execution.js';
import { releaseSimulationPass } from './pass-execution.js';
import { predictSimulationBall } from './ball-physics.js';
import { simulationPassFlight } from './pass-flight.js';
import { strikeContactOn } from './strike-contact.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { launchToArriveIn } from './ball-launch.js';
import { lobSeconds } from './known-lobs.js';
import { punishAerialPush, qualityOfHeader, settleAerialDuel } from './aerial-duel.js';
import { acrobaticStrike } from './acrobatic-strike.js';
import { chooseAskedHeader } from './asked-header.js';
import { chooseHeader } from './header-choice.js';
import { pressTiming, timedQuality } from './press-timing.js';
import { airRequestOf, isSteeredMan } from './steered-man.js';
import { foreheadHeading } from './header-flight.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { isLeaping } from './leap.js';
import { isStickHeld } from './manual-shot-aim.js';
import { firstTimeBoot } from './first-time-strike.js';
import { drawSimulationRandom } from './simulation-runtime.js';

export function redirectSimulationAerial(simulation, player, { touching, time }) {
  if (isLeaping(player)) return player.duel.leap.kind ? strikeInTheAir(simulation, player, { touching, time }) : headBall(simulation, player, { touching, time });
  if (isSteeredMan(simulation, player)) return meetAsAsked(simulation, player, { touching, time });
  if (!simulation.clock.pauseHalfPreparation || !isPlayedAsItComes(simulation, player)) return false;
  Object.assign(simulation.ball, touching);
  const choice = chooseSimulationAerial(simulation, player, { touching, time });
  if (!choice) return false;
  if (choice.kind === 'header' && usesCareerGameplayRules(simulation)) return headBall(simulation, player, { touching, time });
  strikeFirstTime(simulation, player, { choice, touching, time });
  return true;
}

// Up in the air for it: who of them has it is settled first, then what he does with it.
function headBall(simulation, first, { touching, time }) {
  Object.assign(simulation.ball, touching);
  const duel = settleAerialDuel(simulation, first, { touching, time }), { winner } = duel;
  if (punishAerialPush(simulation, duel)) return true;
  const timing = timingOf(simulation, winner, time), quality = qualityOfHeader(winner, { touching, contested: duel.contested });
  const met = { place: touching.position, velocity: touching.velocity, height: touching.height, quality: timing == null ? quality : timedQuality(quality, timing) };
  const choice = (isSteeredMan(simulation, winner) ? chooseAskedHeader : chooseHeader)(simulation, winner, met);
  strikeFirstTime(simulation, winner, { choice: { ...choice, timing, quality: met.quality, facing: foreheadHeading(met, choice.option.target) }, touching, time });
  return true;
}

// How well the player has timed his press, null for everybody else and when he has not pressed.
function timingOf(simulation, player, time) {
  const asked = airRequestOf(simulation, player);
  return asked ? pressTiming(asked, time) : null;
}

/* The man whom the player plays strikes a ball as it comes only when he is told to. One that comes to his head without a leap he heads, and one that is
   to be got away he meets with whatever he has there. */
function meetAsAsked(simulation, player, { touching, time }) {
  const asked = airRequestOf(simulation, player), { height } = touching;
  if (!asked) return false;
  if (height >= RESTART_DATA.aerial.headHeight) return headBall(simulation, player, { touching, time });
  if (asked.action !== 'clear' || height < AERIAL.asked.coming.lowestMetres) return false;
  Object.assign(simulation.ball, touching);
  strikeFirstTime(simulation, player, { choice: { kind: 'volley', result: 'clearance', timing: pressTiming(asked, time), option: kickedAway(simulation, player, asked) }, touching, time });
  return true;
}

function kickedAway(simulation, { teamId, position }, asked) {
  const { footSpeed: speed, footMetres } = AERIAL.asked.clear, { direction } = simulation.teams.find(({ id }) => id === teamId), way = isStickHeld(asked) ? Math.atan2(asked.y, asked.x) : Math.atan2(0, direction);
  return { speed, target: insidePitch({ x: position.x + Math.cos(way) * footMetres, y: position.y + Math.sin(way) * footMetres }) };
}

// Lying in the air. When the referee has seen a foul in it, the ball is dead.
function strikeInTheAir(simulation, player, { touching, time }) {
  Object.assign(simulation.ball, touching);
  const choice = acrobaticStrike(simulation, player, touching);
  if (choice) strikeFirstTime(simulation, player, { choice, touching, time });
  return true;
}

// As it comes, without taking it down.
export function strikeFirstTime(simulation, player, { choice, touching, time }) {
  settleSimulationPass(simulation, { position: touching.position, controlled: true, playerId: player.id, teamId: player.teamId, time });
  const index = emitSimulationEvent(simulation, { type: 'aerialContact', time, kind: choice.kind, result: choice.result,
    fromId: player.id, teamId: player.teamId, fromPos: { ...touching.position }, toPos: { ...choice.option?.target ?? touching.position }, height: touching.height,
    ...(choice.timing == null ? {} : { timing: choice.timing }), ...(choice.manner ? { manner: choice.manner, quality: choice.quality, facing: choice.facing } : {}), ...withBoot(simulation, player, { choice, time }) });
  if (choice.result === 'shot') releaseOpenPlayShot(simulation, player, { ...choice.option, contactTime: time });
  else if (choice.result === 'pass') releaseHeadPass(simulation, player, { ...choice.option, startHeight: touching.height, contactTime: time, style: choice.kind });
  else releaseAerialClearance(simulation, player, { choice, touching, time });
  simulation.events[index].toPos = { ...simulation.ball.position };
  completeAerialContact(simulation, player, { kind: choice.kind, time });
}

function withBoot(simulation, player, { choice, time }) {
  if (!['volley', 'halfVolley'].includes(choice.kind)) return {};
  const target = choice.option?.target ?? simulation.ball.position;
  return { strike: firstTimeBoot(simulation, player, { target, time }) };
}

function completeAerialContact(simulation, player, { kind, time }) {
  Object.assign(simulation.ball, predictSimulationBall(simulation.ball, Math.max(0, simulation.time - time)));
  if (kind === 'bicycle') recoverBicyclePlayer(simulation, player, time);
}

function releaseHeadPass(simulation, player, { speed, ...option }) {
  const metres = pointDistance(simulation.ball.position, option.target);
  simulation.ball.flight = null;
  releaseSimulationPass(simulation, player, { ...option, ...(speed ? { powerFactor: lobSeconds(metres) * speed / metres } : {}) });
  simulation.ball.backpassTeamId = null;
}

function releaseAerialClearance(simulation, player, { choice, touching, time }) {
  const { target, flight } = choice.option ? headedAway(simulation, { quality: choice.timing, ...choice, touching }) : hitAway(simulation, player, touching);
  Object.assign(simulation.ball, flight, { ownerId: null, flight: null, shot: null, carry: null, control: null, assist: null,
    teamId: player.teamId, lastTouchId: player.id, lastTouchTeamId: player.teamId, excludedId: player.id,
    controlAfterTick: simulation.tick + player.limits.reactionTicks, backpassTeamId: null });
  emitSimulationEvent(simulation, { type: 'clearance', time, fromId: player.id, teamId: player.teamId, fromPos: { ...touching.position }, toPos: target });
}

// As fast as it springs off his head, and the farther from where he means it the worse he has met it.
function headedAway(simulation, { option: { target, speed }, quality, touching: { position, height } }) {
  const { straysDegrees, overGroundShare } = AERIAL.clear, turn = (drawSimulationRandom(simulation) * 2 - 1) * (1 - quality) * straysDegrees * Math.PI / 180, x = target.x - position.x, y = target.y - position.y;
  const strayed = insidePitch({ x: position.x + x * Math.cos(turn) - y * Math.sin(turn), y: position.y + x * Math.sin(turn) + y * Math.cos(turn) }), seconds = pointDistance(position, strayed) / (speed * overGroundShare);
  return { target: strayed, flight: launchToArriveIn({ position, height }, { position: strayed, height: 0 }, { seconds, contact: strikeContactOn('header') }) };
}

function hitAway(simulation, player, touching) {
  const settings = RESTART_DATA.aerial, { direction } = simulation.teams.find(team => team.id === player.teamId);
  const error = (drawSimulationRandom(simulation) * 2 - 1) * settings.clearanceError * (1 - effectiveCareerSkill(player, 'technique') / MATCH_SIM_DATA.attributes.maximum);
  const target = insidePitch({ x: touching.position.x + direction * settings.clearanceDistance, y: touching.position.y + error });
  return { target, flight: simulationPassFlight(touching.position, target, { lofted: true, startHeight: touching.height, contact: strikeContactOn('header') }) };
}

const { length, width } = MATCH_SIM_DATA.pitch;
const insidePitch = ({ x, y }) => ({ x: clampSimValue(x, -length / 2, length / 2), y: clampSimValue(y, -width / 2, width / 2) });
