import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { runningSpeed } from '../../../data/match-sim-strikes.json';
import { applyAction, footClearance } from '../match3d/newview/actions.js';
import { placeOf } from '../match3d/newview/body-matrices.js';
import { turnOf } from '../match3d/newview/leg-reach.js';
import { roomBelowHips, STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { advanceStrikeSwings, strikeKind } from './scene-strike-swing.js';
import { claimBoot } from './scene-boot-claims.js';
import { bendToes, bodyFromWorld, drawnToe, hipAboveStance, hipHeight, keepOffGrass, layToes, placeBoot, raiseBoot, toeFromBody, worldFromBody } from './scene-boot.js';
import { standBesideBall, supportShare } from './scene-support-foot.js';
import { finishOwnStep, heelAfterPushOff } from './scene-push-off.js';
import { aimAt, swingTowards } from './scene-boot-pace.js';
import { steadyKnee } from './scene-knee-pace.js';

const { smoothstep, clamp, degToRad } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), pose = SIM_VIEW_DATA.pose, settings = STRIKE_VIEW.boot, otherSide = { Left: 'Right', Right: 'Left' };

/* The strike is laid over the run the player is in: the recorded swing first, then the striking boot along the
   ball's path and the other boot beside the ball. Neither the ball nor the player's root moves to make this fit. */
export function poseStrike(runtime, actor, { sample, frame, seconds }) {
  const strike = drawnStrike(actor, sample), path = strike && describePath(actor, strike, { frame, velocity: sample.velocity }), seen = strike && lastSwing(actor, strike);
  actor.sceneSwings = advanceStrikeSwings(actor.sceneSwings, strike, { time: frame.physicsTime, way: strike && wayToBall(actor, path, seen),
    onTheRun: Math.hypot(sample.velocity.x, sample.velocity.z) >= runningSpeed });
  const { current, lowering } = actor.sceneSwings;
  for (const swing of [lowering, current]) if (swing) layOverRun(actor, swing);
  if (lowering) lowerBoots(runtime, actor, { swing: lowering, replaced: !!current });
  if (current) poseSwing(runtime, actor, { swing: Object.assign(current, { seconds }), seen, path });
}

const drawnStrike = (actor, { celebration, strike }) => celebration || actor.sceneBicycle || actor.sceneAcrobatics || !strike?.target ? null : strike;

function lastSwing(actor, { beganAt }) {
  const last = actor.sceneSwings?.current;
  return last?.strike.beganAt === beganAt ? last : null;
}

function poseSwing(runtime, actor, { swing, seen, path }) {
  path.yaw = turnedBoot(swing, seen, path.yaw);
  const { stood } = actor.sceneStrikeEntry;
  swing.support = standBesideBall(actor, { swing, seen, path, stood });
  swing.ownStep = finishOwnStep(actor, { swing, seen, stood, velocity: path.velocity });
  swing.heelUp = heelAfterPushOff(actor, { swing, seen, stood });
  settleOverBall(actor, { swing, seen, path });
  if (swing.support) standOn(runtime, actor, swing.support);
  if (swing.landed) followBall(actor, { swing, seen, path });
  else swingToBall(runtime, actor, { swing, seen, path });
  steadyKnees(actor, { swing, side: path.side });
  for (const side of ['Left', 'Right']) keepOffGrass(actor, side);
  layToes(actor, path.side);
  swing.toes = { Left: toeFromBody(actor, 'Left'), Right: toeFromBody(actor, 'Right') };
}

// His knees go on as smoothly as in the run. A boot in the air gives a little for that, one that stands or is at the ball does not.
function steadyKnees(actor, { swing: { support, ownStep, down, seconds }, side }) {
  const inTheAir = { [side]: !ownStep?.down, [otherSide[side]]: support?.lands != null };
  for (const boot of Object.keys(inTheAir)) steadyKnee(actor, boot, { toe: placeOf(actor.bones[`${boot}ToeBase`], new THREE.Vector3()), boot: turnOf(actor.bones[`${boot}Foot`], new THREE.Quaternion()), seconds, gives: inTheAir[boot] ? FOOTING.pace.bootGives * (1 - down) : 0 });
}

function standOn(runtime, actor, support) {
  claimBoot(actor, support.side, support.weight);
  bendToes(actor, support.side, (support.heelUp ?? 0) * support.weight);
  placeBoot(actor, support);
  if (support.weight > 0 && support.weight < 1) raiseBoot(actor, { side: support.side, lowest: STANDING_TOE + STRIKE_VIEW.support.leaveMetres * Math.sqrt(1 - support.weight) });
}

function wayToBall(actor, path, seen) {
  return bodyFromWorld(actor, bootTarget(actor, path, { from: path.ball, along: 0 })).distanceTo(drawnToe(actor, seen, path.side));
}

/* The recorded swing belongs to a man who stands: on the run it moves the striking leg and the upper body, and the
   other leg goes on running until it is put beside the ball, and again after it. */
function layOverRun(actor, { name, strike, onTheRun, clipShare, weight, fade }) {
  for (const side of ['Left', 'Right']) bendToes(actor, side, 0);
  const other = strike.foot === 'Left' ? 'Right' : 'Left', leg = ['UpLeg', 'Leg', 'Foot'].map(part => actor.bones[other + part]), run = leg.map(bone => bone.quaternion.clone());
  applyAction(actor.bones, name, clipShare, weight * fade);
  if (onTheRun) leg.forEach((bone, index) => bone.quaternion.copy(run[index]));
  actor.model.updateMatrixWorld(true);
  if (onTheRun) return;
  actor.model.position.y -= footClearance(actor.bones, [other]) * weight * fade;
  actor.model.updateMatrixWorld(true);
}

function describePath(actor, strike, { frame, velocity }) {
  const kind = strikeKind(strike), side = strike.foot, ball = strike.meets ? new THREE.Vector3(strike.meets.x, 0, strike.meets.y) : new THREE.Vector3().copy(frame.ball.struckAt).setY(0);
  const point = strike.point ? new THREE.Vector3(strike.point.x, 0, strike.point.y) : ball.clone();
  const direction = new THREE.Vector3(strike.target.x, 0, strike.target.y).sub(point).normalize();
  const inward = side === 'Left' ? 1 : -1, bearing = wrap(actor.heading - Math.atan2(direction.x, direction.z));
  const elapsed = strike.contactAt == null ? -Infinity : frame.physicsTime - strike.contactAt;
  return { technique: strike.technique, kind, side, inward, point, height: strike.meets?.height ?? 0, recorded: !!strike.point, ball, direction, bearing, elapsed, velocity: new THREE.Vector3().copy(velocity).setY(0), yaw: bootYaw({ technique: strike.technique, inward, bearing }) };
}

// The part of the boot that meets the ball faces the ball's path, as far as an ankle and a hip allow.
function bootYaw({ technique, inward, bearing }) {
  const limit = degToRad(settings.maximumTurnDegrees);
  return clamp(wrap(bearing - inward * degToRad(settings.turnDegrees[technique])), -limit, limit);
}

// The recorded swing goes straight ahead; the further the ball's path is off the body, the more the boot is led back.
function swingToBall(runtime, actor, { swing, seen, path }) {
  if (swing.ownStep) return standOn(runtime, actor, { ...swing.ownStep, weight: 1 });
  bendToes(actor, path.side, swing.heelUp ?? 0);
  if (swing.down > 0) return bringDown(runtime, actor, { swing, seen, path });
  const { kind, side, bearing, yaw, ball } = path, sideways = smoothstep(Math.abs(bearing), ...settings.sidewaysDegrees.map(degToRad));
  const target = bootTarget(actor, path, { from: ball, along: -settings.drawMetres[kind] });
  target.y += settings.drawHeight[kind];
  swing.turned = sideways * swing.drawn;
  placeBoot(actor, { side, target, yaw, weight: swing.turned });
  shortenStride(runtime, actor, { swing, path });
  liftBoot(runtime, actor, { swing, path });
  keepPace(actor, { swing, seen, path });
}

// A short swing has little of the recorded one in it; the boot still leaves the grass before it goes back, and a
// runner's at once.
function liftBoot(runtime, actor, { swing, path }) {
  const { side, kind } = path, back = Math.min(1, swing.drawn / settings.liftShare);
  raiseBoot(actor, { side, lowest: pose.plantHeight + settings.drawHeight[kind] * swing.drawn, weight: swing.onTheRun ? 1 : back, ...bootAfterPushOff(swing) });
}

const bootAfterPushOff = ({ heelUp }) => heelUp == null ? {} : { turn: 1, heelUp };

/* The button catches the boot wherever his stride has it, and the aim can move to his other side. It goes on as fast as it was
   going, and is brought round to the swing as soon as a leg can; it is not put there. */
function keepPace(actor, { swing, seen, path: { side, kind, velocity } }) {
  const { seconds } = swing, last = actor.sceneBoots?.[side], toe = worldFromBody(actor, toeFromBody(actor, side));
  if (!last || !(seconds > 0)) return;
  // From higher up it would come down right past his hip, and the knee would turn over in a single picture.
  toe.y = Math.min(toe.y, settings.highestDrawMetres[kind]);
  swing.aim = aimAt(seen?.aim, toe, { velocity, seconds });
  const way = swingTowards({ toe: last, pace: actor.sceneBootPace?.[side], aim: swing.aim }, { velocity, seconds, fastest: settings.drawSpeed, share: 1 });
  const target = last.clone().addScaledVector(way.add(velocity), seconds);
  // However fast it has come up, it is not thrown higher than the swing takes it.
  target.y = Math.min(target.y, Math.max(toe.y, last.y));
  placeBoot(actor, { side, target, turn: 0, weight: 1, ...bootAfterPushOff(swing) });
}

function turnedBoot(swing, seen, yaw) {
  const farthest = seen ? settings.turnRadiansPerSecond * (swing.time - seen.time) : Infinity;
  swing.yaw = seen?.yaw == null ? yaw : seen.yaw + clamp(yaw - seen.yaw, -farthest, farthest);
  return swing.yaw;
}

/* A player about to strike does not let that foot trail a full stride: it stays within what a downswing can bring
   back to the ball in time. */
function shortenStride(runtime, actor, { swing, path }) {
  const meeting = bootTarget(actor, path, { from: path.ball, along: 0 }), toe = worldFromBody(actor, toeFromBody(actor, path.side));
  const reach = settings.strideMetres[path.kind], trailing = toe.distanceTo(meeting);
  if (trailing <= reach) return;
  const weight = Math.min(1, swing.drawn / settings.strideShare);
  placeBoot(actor, { side: path.side, target: meeting.lerp(toe, reach / trailing), turn: 0, weight });
}

/* Coming down, the boot starts from where it really is, whatever stride the button caught him in. From well behind
   the ball it goes straight there; a tap that finds it at the ball already first draws it back a little. */
function bringDown(runtime, actor, { swing, seen, path }) {
  const { side, yaw, ball, direction } = path, spot = bootTarget(actor, path, { from: ball, along: 0 });
  const started = seen?.descent === swing.descent && seen.raised;
  swing.raised = started || toeBefore(actor, seen, side);
  const from = worldFromBody(actor, swing.raised), short = started ? seen.short : Math.min(shortDraw(from, spot, direction), swing.descent.spare / Math.PI), aside = Math.sin(Math.PI * swing.down) * short;
  swing.short = short;
  swing.carried = started ? seen.carried : carriedOn(actor, { swing, seen, side });
  const target = from.lerp(spot, swing.down).addScaledVector(direction, -aside).add(stillCarried(actor, swing));
  target.y = Math.max(target.y + aside / settings.shortDrawMetres * settings.shortDrawHeight, swing.heelUp == null ? 0 : pose.plantHeight);
  swing.turned = swing.heelUp == null ? swing.down ** settings.turnsAhead : 1;
  swing.yawed = yawedShare(swing, seen);
  placeBoot(actor, { side, target, yaw: yaw * swing.yawed, turn: swing.turned, heelUp: swing.heelUp ?? 0, weight: 1 });
}

// What is left of the way the boot would have gone by itself: it is brought round to the ball, not stopped.
function stillCarried(actor, { carried: { since, way }, time, descent }) {
  const share = clamp((time - since) / (descent.contactAt - since), 0, 1);
  return way.clone().multiplyScalar(share * (1 - share) ** 2).applyAxisAngle(up, actor.heading);
}

function carriedOn(actor, { swing: { time, seconds, descent }, side }) {
  const since = time - seconds, pace = actor.sceneBootPace?.[side];
  return { since, way: pace ? pace.clone().applyAxisAngle(up, -actor.heading).multiplyScalar(descent.contactAt - since) : new THREE.Vector3() };
}

// Where the boot is that comes down. A strike with no time to draw it back takes it from where the last picture showed
// it: still on the grass he stood on with it, or in the middle of his stride.
function toeBefore(actor, seen, side) {
  if (seen) return drawnToe(actor, seen, side);
  const { stood, toes } = actor.sceneStrikeEntry;
  return stood[side] ? bodyFromWorld(actor, stood[side]) : toes?.[side].clone() ?? toeFromBody(actor, side);
}

// A boot that comes off the grass looks where he does, and is turned to the ball on its way down.
function yawedShare({ heelUp, down, time }, seen) {
  return heelUp == null ? 1 : Math.max(down, Math.min(1, (seen?.yawed ?? 0) + (seen ? time - seen.time : 0) / settings.yawSeconds));
}

const shortDraw = (from, spot, direction) => clamp(settings.shortDrawMetres - spot.clone().sub(from).dot(direction), 0, settings.shortDrawMetres);

/* A swing broken off lets both boots down from where the last picture showed them, wherever the ball has gone. When
   the other leg takes the strike over, that swing places the foot he stands on. */
function lowerBoots(runtime, actor, { swing: { strike, toes, yaw, turned = 0, landed, weight, fade, grounded }, replaced }) {
  const held = landed ? weight * fade : fade;
  for (const side of ['Left', 'Right']) {
    const striking = side === strike.foot;
    const target = worldFromBody(actor, toes[side]);
    target.y -= grounded * Math.max(0, target.y - STANDING_TOE);
    if (striking || !replaced) placeBoot(actor, { side, target, yaw, turn: striking ? Math.max(turned, grounded) : 0, weight: held });
    keepOffGrass(actor, side);
  }
}

// It goes on after the ball about as fast as it has come to it, and has stopped when it is up.
function followBall(actor, { swing, seen, path: { side, kind, point, yaw, elapsed }, path }) {
  const progress = clamp(elapsed / settings.followSeconds, 0, 1), along = settings.followMetres[kind];
  swing.slows = seen?.slows ?? clamp((actor.sceneBootPace?.[side].length() ?? 0) * settings.followSeconds / along, ...settings.followSlows);
  const travelled = 1 - (1 - progress) ** swing.slows, target = bootTarget(actor, path, { from: point, along: along * travelled });
  target.y += settings.followHeight[kind] * travelled;
  placeBoot(actor, { side, target, yaw: yaw * (1 - progress), weight: 1 - smoothstep(progress, 0, 1) });
}

function bootTarget(actor, { direction, technique, yaw, height }, { from, along }) {
  const axis = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, actor.heading - yaw);
  return from.clone().addScaledVector(direction, along - settings.contactMetres)
    .addScaledVector(axis, settings.contactAlong[technique]).setY(pose.plantHeight + height);
}

/* He sinks into the strike as his weight comes onto the leg he stands on, and further for a ball or a stand that a
   nearly straight leg would not reach. The body never drops or shoots up at once, whatever the legs are in a hurry
   for. */
function settleOverBall(actor, { swing, seen, path }) {
  const { settleMetres, bendMetres, settledSeconds, loadedSeconds, loadedLegShare, hipSpeed } = STRIKE_VIEW.support, { support, ownStep } = swing, stands = support?.weight ?? supportShare(path), share = swing.landed ? stands : swing.down;
  const target = bootTarget(actor, path, { from: path.elapsed < 0 ? path.ball : path.point, along: 0 });
  const forBall = share * clamp(hipAboveStance(actor, { side: path.side, target, yaw: path.yaw }), settleMetres, bendMetres);
  const loaded = 1 - (1 - loadedLegShare) * smoothstep(path.elapsed, -settledSeconds, loadedSeconds);
  const forStand = support ? stands * hipAboveStance(actor, { ...support, share: loaded }) : 0;
  const forPush = ownStep?.down ? hipAboveStance(actor, ownStep) : 0;
  const hips = hipHeight(actor), settled = hips - Math.min(Math.max(0, forBall, forStand, forPush), roomBelowHips(actor, hips));
  const farthest = seen ? hipSpeed * (swing.time - seen.time) : Infinity;
  swing.hips = seen ? clamp(settled, seen.hips - farthest, seen.hips + farthest) : settled;
  actor.model.position.y += swing.hips - hips;
  actor.model.updateMatrixWorld(true);
}

function wrap(angle) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
