import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { emitSimulationEvent } from './ball-events.js';
import { rollingAlong } from './ball-motion.js';
import { predictSimulationBall } from './ball-physics.js';
import { effectiveCareerKeeperSkill, effectiveCareerSkill } from './career-attributes.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { isKeeperDown, throwToGround } from './keeper-fall.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { claimSimulationKeeperBall } from './keeper-possession.js';
import { loseTheBall } from './lost-ball.js';
import { metresFromOwnGoal, placeFromOwnGoal } from './own-goal.js';
import { drawSimulationRandom, simulationRuntime } from './simulation-runtime.js';
import { activeStrike } from './strike-process.js';

const settings = KEEPER_DECISIONS.smother, { maximum } = MATCH_SIM_DATA.attributes;

/* A keeper who has the man with the ball right before him throws himself at it: nearly always when it has got away from the foot or is being
   taken past him, and once in a while when it is not, because he cannot wait any longer. Where he lands is settled as he goes, so that who
   takes the ball elsewhere in that moment is past him, and he lies there. */
export function smotherAtFeet(simulation) {
  settleSmothers(simulation);
  const carrier = carrierInPlay(simulation);
  if (!carrier) return;
  const { ball } = simulation, team = simulation.teams.find(({ id }) => id !== carrier.teamId), keeper = team.players.find(({ slot, sentOff }) => slot === 'GK' && !sentOff);
  if (!keeper || !canThrowHimself(keeper) || pointDistance(keeper.position, ball.position) > settings.withinMetres) return;
  const aim = aimOf({ keeper, team }, ball, carrier);
  if (!aim || !simulationPenaltyAreaContains(team, aim.place)) return;
  if (drawSimulationRandom(simulation) < temptation(keeper, { isPassing: aim.isPassing, metresFromFoot: pointDistance(carrier.position, ball.position) })) throwAtBall(simulation, keeper, { team, carrier, aim });
}

/* Where he can still have his hands in time, and by when. At a ball that is taken past him he throws himself as far as he can; for any other
   that far away he stays on his feet. */
function aimOf({ keeper, team }, ball, carrier) {
  return [settings.short, settings.long].map(({ seconds, metres }) => {
    const place = whereBallWillBe(ball, carrier, seconds), isPassing = metresFromOwnGoal(place, team) < metresFromOwnGoal(keeper.position, team) + settings.passingMetres;
    return { seconds, place, isPassing, isInReach: pointDistance(keeper.position, place) <= metres && (isPassing || seconds === settings.short.seconds) };
  }).find(({ isInReach }) => isInReach);
}

// The man with the ball in open play, unless he is already shooting: that one the keeper waits for.
function carrierInPlay(simulation) {
  const { ball, referee } = simulation, isStopped = ball.heldBy != null || ball.restart || ball.shot || referee.stoppage;
  return isStopped || activeStrike(ball)?.action === 'shot' ? null : simulationRuntime(simulation).byId.get(ball.ownerId ?? ball.carry?.playerId);
}

const canThrowHimself = keeper => simulationPlayerAvailable(keeper) && !isKeeperDown(keeper);

function whereBallWillBe(ball, { velocity }, seconds) {
  if (ball.carry) return predictSimulationBall(ball, seconds).position;
  return { x: ball.position.x + velocity.x * seconds, y: ball.position.y + velocity.y * seconds };
}

// In a tenth of a second: it is now or never when the ball goes past; else the farther it is from the foot the more, and most of all for him who does not stay calm.
function temptation(keeper, { isPassing, metresFromFoot }) {
  const { closed, open, passing, impatient } = settings.goesShare;
  if (isPassing) return passing;
  const share = clampSimValue((metresFromFoot - settings.closedMetres) / (settings.openMetres - settings.closedMetres), 0, 1);
  return closed + (open - closed) * share + impatient * (1 - effectiveCareerSkill(keeper, 'composure') / maximum);
}

function throwAtBall(simulation, keeper, { team, carrier, aim }) {
  const point = misjudged(simulation, keeper, aim.place), offset = point.y - keeper.position.y, side = Math.sign(offset) || 1, { time } = simulation;
  const meeting = { keeperId: keeper.id, technique: 'low', time: time + aim.seconds, startsAt: time, side, forward: team.direction, reached: true, from: { ...keeper.position }, point, lateral: Math.abs(offset), height: 0 };
  emitSimulationEvent(simulation, { type: 'keeperSmother', fromId: keeper.id, toId: carrier.id, fromPos: { ...keeper.position }, toPos: { ...point }, keeper: { meeting, contact: false } });
  const fromLine = Math.max(0, metresFromOwnGoal(point, team) - settings.behindMetres);
  throwToGround(simulation, keeper, { meeting, mood: 'beaten', landing: placeFromOwnGoal(fromLine, point.y - side * settings.besideMetres, team) });
}

function misjudged(simulation, keeper, { x, y }) {
  const way = drawSimulationRandom(simulation) * Math.PI * 2, metres = drawSimulationRandom(simulation) * settings.misjudgesMetres * (1 - effectiveCareerKeeperSkill(keeper, 'oneOnOne') / maximum);
  return { x: x + Math.cos(way) * metres, y: y + Math.sin(way) * metres };
}

// His hands are at the place he has chosen: is the ball there too?
function settleSmothers(simulation) {
  for (const { players } of simulation.teams) for (const keeper of players) if (isKeeperDown(keeper)) settleSmother(simulation, keeper);
}

function settleSmother(simulation, keeper) {
  const event = simulation.events.findLast(({ type, fromId }) => type === 'keeperSmother' && fromId === keeper.id), { ball } = simulation;
  if (!event || event.success != null || event.keeper.meeting.time > simulation.time + MATCH_SIM_DATA.clock.epsilon) return;
  const metres = pointDistance(ball.position, event.keeper.meeting.point), isThere = !ball.shot && ball.heldBy == null && !ball.restart && ball.height <= settings.highestMetres && metres <= settings.touchMetres;
  event.success = isThere;
  event.keeper.contact = isThere;
  if (!isThere) return;
  if (metres <= settings.handsMetres) claimSimulationKeeperBall(simulation, keeper, { kind: 'oneOnOne' });
  else pushAway(simulation, keeper);
}

// Only his fingers get there.
function pushAway(simulation, keeper) {
  const { ball } = simulation, carrier = simulationRuntime(simulation).byId.get(ball.ownerId ?? ball.carry?.playerId);
  if (carrier) loseTheBall(simulation, carrier);
  const { x, y } = keeper.position, away = pointDistance(ball.position, keeper.position) || 1, speed = settings.pushSpeed;
  Object.assign(ball, rollingAlong({ x: (ball.position.x - x) / away * speed, y: (ball.position.y - y) / away * speed }), { lastTouchId: keeper.id, lastTouchTeamId: keeper.teamId });
}
