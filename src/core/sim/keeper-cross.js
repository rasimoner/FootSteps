import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { simulationPenaltyAreaContains } from './keeper-positioning.js';
import { claimSimulationKeeperBall } from './keeper-possession.js';
import { takesInBothHands } from './keeper-high-ball.js';
import { emitSimulationEvent, settleSimulationPass } from './ball-events.js';
import { predictSimulationBall } from './ball-physics.js';
import { knocked } from './ball-impact.js';
import { clampSimValue, pointDistance, pointTowards } from './geometry.js';

const settings = MATCH_SIM_DATA.goalkeeper.crossPunch;

function defendingCrossTeam(simulation, keeper) {
  const { ball } = simulation;
  if (keeper.slot !== 'GK' || !ball.flight?.cross || ball.flight.teamId === keeper.teamId || ball.shot ||
    ball.backpassTeamId === keeper.teamId || !usesCareerGameplayRules(simulation)) return null;
  return simulation.teams.find(team => team.id === keeper.teamId);
}

function needsPunch(ball) {
  const speed = Math.hypot(ball.velocity.x, ball.velocity.y, ball.verticalVelocity);
  return ball.height >= settings.minimumHeight &&
    (ball.height > MATCH_SIM_DATA.ball.reachableHeight || speed > MATCH_SIM_DATA.goalkeeper.claimSpeed);
}

export function keeperCrossContactMotion(simulation, keeper, motion) {
  const team = defendingCrossTeam(simulation, keeper);
  if (!team || !simulationPenaltyAreaContains(team, motion.before.position) ||
    !simulationPenaltyAreaContains(team, motion.after.position)) return motion;
  if (!needsPunch(motion.before) && !needsPunch(motion.after)) return motion;
  return { ...motion, radius: settings.reach, reachableHeight: settings.maximumHeight };
}

/* Where and when he is going to have his hands or his fists at the cross that is in the air, if that is soon: the picture has him jump for it in
   time. It decides nothing. */
export function foreseeKeeperCross(simulation, keeper) {
  const team = defendingCrossTeam(simulation, keeper), { foreseenSeconds, foreseesEverySeconds } = KEEPER_DECISIONS.highBall;
  if (!team) return null;
  const isThere = seconds => isAtHisGloves(simulation, keeper, seconds);
  for (let seconds = foreseesEverySeconds; seconds <= foreseenSeconds; seconds += foreseesEverySeconds) {
    if (isThere(seconds)) return seenCross(simulation, { team, keeper, seconds: firstMoment(isThere, seconds - foreseesEverySeconds, seconds) });
  }
  return null;
}

function isAtHisGloves({ ball }, keeper, seconds) {
  const { position, height } = predictSimulationBall(ball, seconds);
  return height <= settings.maximumHeight && pointDistance(position, whereHeWillBe(keeper, seconds)) <= settings.reach;
}

// When `isThere` becomes true, not at `before` yet and at `after` for sure.
function firstMoment(isThere, before, after) {
  if (after - before <= KEEPER_DECISIONS.highBall.foreseesToSeconds) return after;
  const between = (before + after) / 2;
  return isThere(between) ? firstMoment(isThere, before, between) : firstMoment(isThere, between, after);
}

function seenCross({ ball, physicsTime }, { team, keeper, seconds }) {
  const coming = predictSimulationBall(ball, seconds);
  if (!needsPunch(coming) || !simulationPenaltyAreaContains(team, coming.position)) return null;
  return { time: physicsTime + seconds, point: coming.position, height: coming.height, from: whereHeWillBe(keeper, seconds) };
}

// He goes on as he goes now, but not past the place he goes to.
function whereHeWillBe({ position, velocity, target }, seconds) {
  const metres = Math.hypot(velocity.x, velocity.y) * seconds;
  return metres > 0 && target ? pointTowards(position, target, Math.min(metres, pointDistance(position, target))) : { ...position };
}

// Whether he has it in his hands at once: what comes to him slowly and low he takes like any other ball.
export function catchSimulationCross(simulation, { player }, { touching, time }) {
  if (!defendingCrossTeam(simulation, player) || !needsPunch(touching) || !takesInBothHands(simulation, player, touching)) return false;
  Object.assign(simulation.ball, touching);
  claimSimulationKeeperBall(simulation, player, { time, kind: 'cross' });
  return true;
}

export function punchSimulationCross(simulation, contact, { touching, time, remaining }) {
  const { player, previous, fraction } = contact, team = defendingCrossTeam(simulation, player);
  if (!team || !needsPunch(touching) || touching.height > settings.maximumHeight ||
    !simulationPenaltyAreaContains(team, touching.position)) return null;
  const root = { x: previous.x + (player.position.x - previous.x) * fraction, y: previous.y + (player.position.y - previous.y) * fraction };
  if (pointDistance(root, touching.position) > settings.reach + MATCH_SIM_DATA.clock.epsilon) return null;
  return releasePunchedCross(simulation, { player, root, direction: team.direction }, { touching, time, remaining });
}

function releasePunchedCross(simulation, { player, root, direction }, { touching, time, remaining }) {
  const released = punchFlight(touching, direction);
  settleSimulationPass(simulation, { position: touching.position, controlled: false, playerId: player.id, teamId: player.teamId, time });
  Object.assign(simulation.ball, predictSimulationBall(released, remaining), {
    ownerId: null, heldBy: null, flight: null, carry: null, control: null, assist: null, backpassTeamId: null,
    lastTouchId: player.id, lastTouchTeamId: player.teamId, excludedId: player.id,
    controlAfterTick: simulation.tick + player.limits.reactionTicks,
  });
  emitSimulationEvent(simulation, { type: 'keeperPunch', time, fromId: player.id, teamId: player.teamId,
    fromPos: root, toPos: { ...touching.position }, height: touching.height, success: true });
  return { before: released, seconds: remaining, startTime: time };
}

function punchFlight(ball, direction) {
  const speed = Math.hypot(ball.velocity.x, ball.velocity.y);
  const forward = clampSimValue(speed * settings.speedFactor, settings.minimumSpeed, settings.maximumSpeed);
  return knocked(ball, { velocity: { x: direction * forward, y: ball.velocity.y * settings.sideFactor }, verticalVelocity: settings.liftSpeed });
}
