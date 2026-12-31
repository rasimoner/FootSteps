import MATCH_SIM_DATA from '../../data/match-sim.json';
import DEFENCE_DATA from '../../data/match-sim-team-defence.json';
import PLAYER_DEFENCE from '../../data/player-defence.json';
import { backLineMetres, gaitInLine, gaitToMan } from './back-line.js';
import { careerIndividualPressRanking } from './career-individual-decisions.js';
import { markingPlace, shareOutMen } from './defensive-marking.js';
import { simulationPlayerAvailable } from './duel-state.js';
import { usesCareerGameplayRules } from './gameplay-rules.js';
import { clampSimValue, pointDistance } from './geometry.js';
import { goalLineCover } from './goal-line-cover.js';
import { goalSideOf, metresFromOwnGoal, placeFromOwnGoal } from './own-goal.js';
import { huntsAfterLoss } from './loss-reaction.js';
import { whoShutsPass } from './lane-shutting.js';
import { calledMan, takesOver } from './second-man.js';
import { isLetGo } from './shadowing.js';
import { canPressNow, pressesOnHisOwn, pressingOrder, pressingTarget } from './press-choice.js';
import { planPressureLanes } from './press-support.js';
import { simulationRuntime } from './simulation-runtime.js';

const { press, cover, cross, lanes } = DEFENCE_DATA, { secondMan } = PLAYER_DEFENCE;

/* What a team does without the ball in a career match: one goes to the man on the ball, one stays behind him, the men near the goal
   are shared out, and the others stand where a pass would go. */
export function planTeamDefence(context) {
  const { simulation, team, manualId, isLed } = context, defence = { ...context, lineMetres: backLineMetres(simulation, team) };
  defence.available = defence.available.filter(({ id }) => id !== manualId);
  const presser = isInKeepersHands(simulation) ? null : choosePresser(defence, context.available);
  if (presser) {
    planPressureLanes(defence, presser, give);
    if (presser.id === calledMan(simulation)) shutNearestPass(defence, presser);
    else planCover(defence, presser);
    if (!isLed) shutWorstPass(defence, presser);
  }
  const lastMan = goalLineCover(defence);
  if (lastMan) give(defence, lastMan.player, { role: 'goalLine', target: lastMan.target });
  for (const { man, player } of shareOutMen(defence, defence.threat.id)) give(defence, player, { role: 'mark', target: markingPlace(simulation, player, { ...defence, man }), laneTargetId: man.id });
  manCrossingSpots(defence);
  planRebound(defence);
  standInPassingLanes(defence);
}

// Nobody may stand in the way of a keeper who is about to send the ball out: they all go back to their places.
const isInKeepersHands = ({ ball }) => ball.heldBy != null;

function give(defence, player, instruction) {
  if (!player) return;
  defence.plan.set(player.id, { coveringId: null, laneTargetId: null, ...instruction });
  defence.available = defence.available.filter(({ id }) => id !== player.id);
}

function choosePresser(defence, everybody) {
  const { simulation, team, manualId, threat, lineMetres } = defence;
  const steered = everybody.find(({ id }) => id === manualId), called = everybody.find(({ id }) => id === calledMan(simulation));
  if (called) { give(defence, called, { role: 'press', target: pressingTarget(called, { place: threat.position, threat }) }); return called; }
  if (steered && isHisToPress(defence, steered)) { give(defence, steered, { role: 'press', target: { ...threat.position } }); return steered; }
  const told = careerIndividualPressRanking(simulation, team, { candidates: defence.available, manualId });
  const order = pressingOrder(simulation, team, { candidates: defence.available.filter(player => told?.includes(player) || goesForBall(player, defence)), lineMetres, threat });
  const best = order.find(({ player }) => player === told?.[0]), pressing = order.find(({ player: { role } }) => role === 'press');
  const { player, place } = [best ?? order[0], pressing, ...order].find(option => option && canPressNow(simulation, option.player, threat)) ?? {};
  if (player) give(defence, player, { role: 'press', target: pressingTarget(player, { place, threat }) });
  return player;
}

// The man in the player's hand goes for it himself when he is left alone or runs there; but the one who is nearer goes as if nobody were led.
function isHisToPress(defence, steered) {
  const { simulation, threat } = defence;
  if (takesOver(simulation, steered)) return true;
  return (isLetGo(simulation, steered) || pressesOnHisOwn(steered, threat)) && !isSomebodyNearer(defence, steered);
}

const isSomebodyNearer = ({ available, threat }, steered) => available.some(({ position }) => pointDistance(position, threat.position) + press.nearerByMetres < pointDistance(steered.position, threat.position));

// Far from its goal a team lets the ball be until it comes near, unless it has just lost it and hunts for it; before its own goal somebody always goes.
function goesForBall({ position }, { team, threat }) {
  return metresFromOwnGoal(threat.position, team) <= press.everywhereWithinMetres || huntsAfterLoss(team) || pointDistance(position, threat.position) <= team.pressTriggerDistance;
}

/* The player has sent a man to the ball: whoever would stay behind him stands in the way of the nearest pass instead. Nobody is there then for the
   one who gets past them. */
function shutNearestPass(defence, presser) {
  const { simulation: { teams, ball }, team, threat, available } = defence, rivals = teams.find(({ id }) => id !== team.id).players;
  const outlet = nearestTo(threat.position, rivals.filter(({ id, slot, sentOff }) => slot !== 'GK' && !sentOff && id !== threat.id));
  if (!outlet || pointDistance(outlet.position, threat.position) > secondMan.outletMetres) return;
  const target = onTheWay(outlet.position, ball.position, secondMan.shutsShare);
  give(defence, nearestTo(target, available), { role: 'pressLane', target, coveringId: presser.id, laneTargetId: outlet.id });
}

/* While one goes to the man on the ball another one stands in the way of the short pass that would hurt them the most. In a team that the player leads the
   second man is his to call. */
function shutWorstPass(defence, presser) {
  const { player, place, outlet } = whoShutsPass(defence, presser) ?? {};
  if (player) give(defence, player, { role: 'pressLane', target: place, coveringId: presser.id, laneTargetId: outlet.id });
}

// Behind the one who presses: the midfield as long as there is room before the back line, and there the back line itself.
function planCover(defence, presser) {
  const { team, threat, lineMetres, available } = defence, behind = goalSideOf(threat.position, cover.behindMetres, team);
  const isOnLine = metresFromOwnGoal(behind, team) <= lineMetres + cover.onLineWithinMetres;
  const target = isOnLine ? placeFromOwnGoal(lineMetres, behind.y, team) : behind;
  const player = nearestTo(target, available.filter(({ line }) => (line === 'defence') === isOnLine)) ?? nearestTo(target, available);
  give(defence, player, { role: 'cover', target, coveringId: presser.id });
}

function nearestTo(place, players) {
  return players.toSorted((left, right) => pointDistance(left.position, place) - pointDistance(right.position, place))[0];
}

// With the ball out wide near the goal a cross may come: near post, far post and penalty spot each have somebody, with a man of his own or without.
function manCrossingSpots(defence) {
  const { simulation: { ball }, team, plan, lineMetres } = defence, metres = metresFromOwnGoal(ball.position, team);
  if (metres > cross.ballWithinMetres || Math.abs(ball.position.y) < cross.ballWideMetres) return;
  const side = Math.sign(ball.position.y), post = MATCH_SIM_DATA.pitch.goalWidth / 2, spotAt = (depth, y) => placeFromOwnGoal(Math.max(depth, lineMetres - cross.behindLineMetres), y, team);
  for (const spot of [spotAt(cross.postMetres, side * post), spotAt(cross.spotMetres, 0), spotAt(cross.farPostMetres, -side * post)]) {
    const isManned = [...plan.values()].some(({ role, target }) => role !== 'keeper' && role !== 'press' && pointDistance(target, spot) <= cross.mannedWithinMetres);
    if (!isManned) give(defence, nearestTo(spot, defence.available), { role: 'zone', target: spot });
  }
}

// A ball that is cleared or saved drops at the edge of the six-yard box and behind it.
function planRebound(defence) {
  const { simulation: { ball }, team } = defence, { triggerDistance, reboundDepth, reboundSideFactor } = MATCH_SIM_DATA.boxDefending;
  if (metresFromOwnGoal(ball.position, team) > triggerDistance) return;
  const target = placeFromOwnGoal(reboundDepth, ball.position.y * reboundSideFactor, team);
  give(defence, nearestTo(target, defence.available.filter(({ line }) => line !== 'defence')), { role: 'rebound', target });
}

/* Everybody else keeps his place in the block and steps from there into the way of a pass: the opponent nearest to the goal has the
   first call on whoever is nearest to him, and those behind the ball go without. */
function standInPassingLanes(defence) {
  const { simulation, plan, threat } = defence, free = new Set(defence.available.filter(({ line }) => line !== 'defence'));
  for (const man of openMen(defence)) {
    const lane = inTheLane(man.position, simulation.ball.position), player = nearestPlace(lane, free, plan);
    if (!player) continue;
    free.delete(player);
    plan.get(player.id).target = stepInto(plan.get(player.id).target, lane);
  }
  for (const { id, line } of defence.available) if (line !== 'defence') plan.get(id).target = offTheBall(plan.get(id).target, threat.position);
}

// The ones nobody has been given yet and who could get a pass, the most dangerous one first.
function openMen({ simulation, team, plan, threat }) {
  const marked = new Set([...plan.values()].map(({ laneTargetId }) => laneTargetId)), farthest = metresFromOwnGoal(threat.position, team) + lanes.behindBallMetres;
  return simulation.teams.find(({ id }) => id !== team.id).players
    .filter(({ id, slot, sentOff, position }) => slot !== 'GK' && !sentOff && id !== threat.id && !marked.has(id) && metresFromOwnGoal(position, team) <= farthest)
    .toSorted((left, right) => metresFromOwnGoal(left.position, team) - metresFromOwnGoal(right.position, team));
}

function nearestPlace(lane, players, plan) {
  let best, nearest = lanes.nearMetres;
  for (const player of players) {
    const metres = pointDistance(plan.get(player.id).target, lane);
    if (metres < nearest) { best = player; nearest = metres; }
  }
  return best;
}

// Two are enough at the ball: a third one there leaves somebody else alone.
function offTheBall(place, ball) {
  const away = pointDistance(place, ball), share = lanes.keepsOffMetres / (away || 1);
  return away >= lanes.keepsOffMetres ? place : { x: ball.x + (place.x - ball.x) * share, y: ball.y + (place.y - ball.y) * share };
}

const onTheWay = (from, to, share) => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
const inTheLane = (man, ball) => onTheWay(man, ball, lanes.shadowShare);

function stepInto(place, lane) {
  const share = clampSimValue(lanes.shiftMetres / (pointDistance(place, lane) || 1), 0, 1);
  return { x: place.x + (lane.x - place.x) * share, y: place.y + (lane.y - place.y) * share };
}

/* Between two decisions a man keeps his place all the same: the back line goes up and back as one, and a marker goes with his man. */
export function holdDefenceTogether(simulation, team, manualId) {
  if (!usesCareerGameplayRules(simulation) || simulation.ball.teamId === team.id) return;
  const lineMetres = backLineMetres(simulation, team), { byId } = simulationRuntime(simulation);
  for (const player of team.players.filter(candidate => candidate.id !== manualId && simulationPlayerAvailable(candidate))) {
    // A match that was saved by an earlier version may have a marker without a man until his next decision.
    const man = player.role === 'mark' ? byId.get(player.laneTargetId) : null;
    if (man) goAt(player, markingPlace(simulation, player, { man, team, lineMetres }), gaitToMan);
    else if (staysOnLine(player)) goAt(player, placeFromOwnGoal(lineMetres, player.target.y, team), gaitInLine);
  }
}

const staysOnLine = ({ line, role }) => line === 'defence' && ['block', 'cover', 'zone'].includes(role);

function goAt(player, target, gaitOver) {
  Object.assign(player, { target, gait: gaitOver(pointDistance(player.position, target)) });
}
