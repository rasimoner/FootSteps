import { MathUtils, Vector3 } from 'three';
import { observedSimulationGoal } from './scene-atmosphere.js';
import { simulationWorldPoint } from './scene-frame.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';

const tune = SIM_VIEW_DATA.goalCelebration;
const eased = (value, end) => MathUtils.smoothstep(value, 0, end);
const ground = position => new Vector3(position.x, 0, position.z);
const directionOf = (from, to) => to.clone().sub(from).normalize();
const yaw = direction => Math.atan2(direction.x, direction.z);

export function goalCelebrationKind(goal) {
  const own = goal.score?.[goal.teamId];
  const other = Object.entries(goal.score ?? {}).find(([id]) => id !== goal.teamId)?.[1];
  if (own < other) return 'retrieve';
  if (own === other + 1 && goal.matchTime >= tune.lateMatchSeconds) return 'knee-slide';
  return 'fist-pump';
}

export function createGoalCelebration() {
  let plan;
  return {
    hasShot: frame => plan?.goal.time != null && observedSimulationGoal(frame)?.time === plan.goal.time,
    sample(frame) {
      const goal = frame.phase === 'goal' ? observedSimulationGoal(frame) : null;
      if (!goal?.toPos) return null;
      if (plan?.goal.time !== goal.time) plan = createPlan(frame, goal);
      const elapsed = frame.physicsTime - goal.time;
      if (!plan || elapsed < tune.shotStartSeconds || elapsed >= tune.playerShotSeconds) return null;
      return presentGoal(frame, plan);
    },
  };
}

function createPlan(frame, goal) {
  const scorer = frame.players.find(player => player.id === goal.fromId);
  if (!scorer || scorer.slot === 'GK') return null;
  const kind = goalCelebrationKind(goal), origin = ground(scorer.position);
  const net = ground(simulationWorldPoint(goal.toPos));
  net.x += Math.sign(net.x) * tune.netDepth;
  if (kind === 'retrieve') net.z = MathUtils.clamp(net.z, -tune.retrieve.netSideLimit, tune.retrieve.netSideLimit);
  const mates = kind === 'retrieve' ? [] : nearbyTeammates(frame, scorer, origin).slice(0, tune.teammates[kind]);
  const background = kind === 'fist-pump' ? freezeOpponents(frame.players, scorer.teamId) : null;
  const facing = celebrationDirection({ scorer, origin, net, mates });
  return { goal, kind, origin, net, mates, facing, background, scorer: scorer.id };
}

function nearbyTeammates(frame, scorer, origin) {
  return frame.players.filter(player => player.teamId === scorer.teamId && player.slot !== 'GK' && player.id !== scorer.id)
    .map(player => ({ id: player.id, position: ground(player.position), distance: origin.distanceTo(ground(player.position)) }))
    .sort((left, right) => left.distance - right.distance);
}

function freezeOpponents(players, teamId) {
  return new Map(players.filter(player => player.teamId !== teamId).map(player => [player.id, player.position]));
}

function celebrationDirection({ scorer, origin, net, mates }) {
  if (mates.length) return directionOf(origin, mates[0].position);
  const sideways = Math.sign(origin.z) || 1;
  const towardCorner = new Vector3(Math.sign(net.x) * tune.cornerBias, 0, sideways);
  if (Math.abs(origin.z) >= MATCH_SIM_DATA.pitch.width / 2 - tune.touchlineMargin) towardCorner.z *= -1;
  if (!towardCorner.lengthSq()) towardCorner.set(Math.sin(scorer.heading), 0, Math.cos(scorer.heading));
  return towardCorner.normalize();
}

function presentGoal(frame, plan) {
  const elapsed = frame.physicsTime - plan.goal.time;
  const performance = scorerPerformance(plan, elapsed);
  const players = frame.players.map(player => stagePlayer(player, plan, { elapsed, performance }));
  const ball = plan.kind === 'retrieve' ? { ...frame.ball, position: restingGoalBall(plan.net), heldBy: null } : frame.ball;
  return { kind: plan.kind, focus: performance.position, facing: performance.facing, side: Math.sign(plan.net.x), corner: performance.corner,
    grip: performance.grip, frame: { ...frame, players, ball } };
}

function restingGoalBall(net) { return net.clone().setY(MATCH_SIM_DATA.ball.radius); }

function scorerPerformance(plan, elapsed) {
  if (plan.kind === 'retrieve') return retrieveBall(plan, elapsed);
  if (plan.kind === 'knee-slide') return slideToSupporters(plan, elapsed);
  return { position: plan.origin.clone().addScaledVector(plan.facing, tune.pumpDistance * eased(elapsed, tune.playerShotSeconds)),
    facing: plan.facing, action: 'fistPump' };
}

function retrieveBall(plan, elapsed) {
  const back = new Vector3(-Math.sign(plan.net.x), 0, 0);
  const start = plan.net.clone().addScaledVector(back, tune.retrieve.startDistance);
  const contact = plan.net.clone().addScaledVector(back, tune.retrieve.reachDistance);
  const { pickupSeconds, carrySeconds, turnStartSeconds, turnEndSeconds, runDistance } = tune.retrieve;
  const weight = MathUtils.smoothstep(elapsed, pickupSeconds, carrySeconds);
  const position = start.lerp(contact, eased(elapsed, pickupSeconds));
  position.addScaledVector(back, runDistance * eased(elapsed - turnStartSeconds, tune.playerShotSeconds - turnStartSeconds));
  const turn = MathUtils.smoothstep(elapsed, turnStartSeconds, turnEndSeconds);
  const angle = yaw(back) + Math.PI * (1 - turn);
  const reach = MathUtils.smoothstep(elapsed, tune.retrieve.reachStartSeconds, pickupSeconds);
  return { position, facing: new Vector3(Math.sin(angle), 0, Math.cos(angle)),
    action: elapsed < carrySeconds ? 'scoopGoalBall' : 'carryGoalBall',
    actionTime: elapsed < carrySeconds ? plan.goal.time : plan.goal.time + carrySeconds,
    grip: reach > 0 ? { id: plan.scorer, weight, reach } : null };
}

function slideToSupporters(plan, elapsed) {
  const touchline = Math.sign(plan.origin.z) || 1;
  const end = Math.sign(plan.net.x);
  const corner = new Vector3(end * fieldEdge('length'), 0, touchline * fieldEdge('width'));
  const finish = corner.clone().add(new Vector3(-end * tune.corner.endInset, 0, -touchline * tune.corner.touchInset));
  const direction = new Vector3(end * tune.cornerBias, 0, touchline).normalize();
  const slideProgress = MathUtils.clamp(elapsed / tune.playerShotSeconds, 0, 1);
  const position = finish.addScaledVector(direction, -tune.slideDistance * (1 - slideProgress) ** 2);
  return { position, facing: direction, corner, action: 'kneeSlide',
    onKnees: MathUtils.smoothstep(elapsed, tune.slidePlantStart, tune.slidePlantFull) };
}

function fieldEdge(axis) { return MATCH_SIM_DATA.pitch[axis] / 2; }

function stagePlayer(player, plan, { elapsed, performance }) {
  if (player.id === plan.scorer) return actorSample(player, { ...performance, time: performance.actionTime ?? plan.goal.time });
  const index = plan.mates.findIndex(mate => mate.id === player.id);
  if (index >= 0) return stageTeammate(player, plan, { elapsed, performance, index });
  const position = plan.background?.get(player.id);
  return position ? { ...player, position, velocity: new Vector3() } : player;
}

function stageTeammate(player, plan, { elapsed, performance, index }) {
  const right = new Vector3(performance.facing.z, 0, -performance.facing.x).multiplyScalar(index === 0 ? -1 : 1);
  const trailing = plan.kind === 'knee-slide';
  const spacing = trailing ? tune.corner.teammateSpacing : tune.teammateSpacing;
  const trail = trailing ? tune.teammateSpacing : 0;
  const distanceLeft = Math.max(0, tune.teammateEntryDistance - elapsed * tune.teammateSpeed);
  const position = performance.position.clone()
    .addScaledVector(right, spacing + distanceLeft)
    .addScaledVector(performance.facing, -trail - distanceLeft * tune.teammateEntryAngle);
  position.x = MathUtils.clamp(position.x, -fieldEdge('length') + tune.touchlineMargin, fieldEdge('length') - tune.touchlineMargin);
  position.z = MathUtils.clamp(position.z, -fieldEdge('width') + tune.touchlineMargin, fieldEdge('width') - tune.touchlineMargin);
  return actorSample(player, { position, facing: directionOf(position, performance.position),
    action: 'greetScorer', time: plan.goal.time + tune.teammateGestureDelay });
}

function actorSample(player, pose) {
  return { ...player, position: pose.position, velocity: new Vector3(), heading: yaw(pose.facing), celebration: { action: pose.action, time: pose.time, onKnees: pose.onKnees } };
}
