import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { applyAction, footClearance } from '../match3d/newview/actions.js';
import { boneOffset } from '../match3d/newview/rig.js';
import { advanceStrikeSwings, strikeKind } from './scene-strike-swing.js';

const { smoothstep, clamp, degToRad } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), pose = SIM_VIEW_DATA.pose, settings = STRIKE_VIEW.boot;

/* The strike is laid over the run the player is in: the recorded swing first, then the striking boot along the
   ball's path and the other boot beside the ball. Neither the ball nor the player's root moves to make this fit. */
export function poseStrike(runtime, actor, { sample, frame }) {
  const strike = drawnStrike(actor, sample), path = strike && describePath(actor, strike, frame), seen = strike && lastSwing(actor, strike);
  actor.sceneSwings = advanceStrikeSwings(actor.sceneSwings, strike, { time: frame.physicsTime, speed: Math.hypot(sample.velocity.x, sample.velocity.z),
    way: strike && wayToBall(actor, path, seen) });
  const { current, lowering } = actor.sceneSwings;
  for (const swing of [lowering, current]) if (swing) layOverRun(actor, swing);
  if (lowering) lowerBoots(runtime, actor, { swing: lowering, replaced: !!current });
  if (current) poseSwing(runtime, actor, { swing: current, seen, path });
}

const drawnStrike = (actor, { celebration, strike }) => celebration || actor.sceneBicycle || !strike?.target ? null : strike;

function lastSwing(actor, { beganAt }) {
  const last = actor.sceneSwings?.current;
  return last?.strike.beganAt === beganAt ? last : null;
}

function poseSwing(runtime, actor, { swing, seen, path }) {
  path.yaw = turnedBoot(swing, seen, path.yaw);
  settleOverBall(actor, { swing, path });
  plantSupportFoot(runtime, actor, { swing, seen, path });
  if (swing.landed) followBall(runtime, actor, path);
  else swingToBall(runtime, actor, { swing, seen, path });
  swing.toes = { Left: toeFromBody(actor, 'Left'), Right: toeFromBody(actor, 'Right') };
}

function wayToBall(actor, path, seen) {
  return bodyFromWorld(actor, bootTarget(actor, path, { from: path.ball, along: 0 })).distanceTo(drawnToe(actor, seen, path.side));
}

// Where the last picture showed the boot; without one, where the run has it.
const drawnToe = (actor, seen, side) => seen?.toes[side] ?? toeFromBody(actor, side);

function layOverRun(actor, { name, clipShare, weight, fade }) {
  applyAction(actor.bones, name, clipShare, weight * fade);
  actor.model.updateMatrixWorld(true);
  actor.model.position.y -= footClearance(actor.bones) * weight * fade;
  actor.model.updateMatrixWorld(true);
}

function describePath(actor, strike, frame) {
  const kind = strikeKind(strike), side = strike.foot, ball = new THREE.Vector3().copy(frame.ball.position).setY(0);
  const point = strike.point ? new THREE.Vector3(strike.point.x, 0, strike.point.y) : ball.clone();
  const direction = new THREE.Vector3(strike.target.x, 0, strike.target.y).sub(point).normalize();
  const inward = side === 'Left' ? 1 : -1, bearing = wrap(actor.heading - Math.atan2(direction.x, direction.z));
  const elapsed = strike.contactAt == null ? -Infinity : frame.physicsTime - strike.contactAt, notice = strike.contactAt - (strike.committedAt ?? strike.beganAt);
  return { technique: strike.technique, kind, side, inward, point, ball, direction, bearing, elapsed, notice, yaw: bootYaw({ technique: strike.technique, inward, bearing }) };
}

// The part of the boot that meets the ball faces the ball's path, as far as an ankle and a hip allow.
function bootYaw({ technique, inward, bearing }) {
  const limit = degToRad(settings.maximumTurnDegrees);
  return clamp(wrap(bearing - inward * degToRad(settings.turnDegrees[technique])), -limit, limit);
}

// The recorded swing goes straight ahead; the further the ball's path is off the body, the more the boot is led back.
function swingToBall(runtime, actor, { swing, seen, path }) {
  if (swing.down > 0) return bringDown(runtime, actor, { swing, seen, path });
  const { kind, side, bearing, yaw, ball } = path, sideways = smoothstep(Math.abs(bearing), ...settings.sidewaysDegrees.map(degToRad));
  const target = bootTarget(actor, path, { from: ball, along: -settings.drawMetres[kind] });
  target.y += settings.drawHeight[kind];
  swing.turned = sideways * swing.drawn;
  placeBoot(runtime, actor, { side, target, yaw, weight: swing.turned });
  shortenStride(runtime, actor, { swing, path });
  liftBoot(runtime, actor, { swing, path });
  if (seen) keepPace(runtime, actor, { swing, seen, side });
}

// A short swing has little of the recorded one in it; the boot still leaves the grass on its way back.
function liftBoot(runtime, actor, { swing, path }) {
  const { side, kind } = path, target = worldFromBody(actor, toeFromBody(actor, side)), lowest = pose.plantHeight + settings.drawHeight[kind] * swing.drawn;
  if (target.y < lowest) placeBoot(runtime, actor, { side, target: target.setY(lowest), turn: 0, weight: Math.min(1, swing.drawn / settings.strideShare) });
}

// The aim can move to his other side under the button. The boot then goes there; it is not put there.
function keepPace(runtime, actor, { swing, seen, side }) {
  const last = seen.toes[side], way = toeFromBody(actor, side).sub(last), farthest = settings.drawSpeed * (swing.time - seen.time);
  if (way.length() > farthest) placeBoot(runtime, actor, { side, target: worldFromBody(actor, last.clone().add(way.setLength(farthest))), turn: 0, weight: 1 });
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
  placeBoot(runtime, actor, { side: path.side, target: meeting.lerp(toe, reach / trailing), turn: 0, weight });
}

/* Coming down, the boot starts from where it really is, whatever stride the button caught him in. From well behind
   the ball it goes straight there; a tap that finds it at the ball already first draws it back a little. */
function bringDown(runtime, actor, { swing, seen, path }) {
  const { side, yaw, ball, direction } = path, spot = bootTarget(actor, path, { from: ball, along: 0 });
  const started = seen?.descent === swing.descent && seen.raised;
  swing.raised = started || drawnToe(actor, seen, side);
  const from = worldFromBody(actor, swing.raised), short = started ? seen.short : Math.min(shortDraw(from, spot, direction), swing.descent.spare / Math.PI), aside = Math.sin(Math.PI * swing.down) * short;
  swing.short = short;
  const target = from.lerp(spot, swing.down).addScaledVector(direction, -aside);
  target.y += aside / settings.shortDrawMetres * settings.shortDrawHeight;
  swing.turned = swing.down;
  placeBoot(runtime, actor, { side, target, yaw, turn: swing.turned, weight: 1 });
}

const shortDraw = (from, spot, direction) => clamp(settings.shortDrawMetres - spot.clone().sub(from).dot(direction), 0, settings.shortDrawMetres);

/* A swing broken off lets both boots down from where the last picture showed them, wherever the ball has gone. When
   the other leg takes the strike over, that swing places the foot he stands on. */
function lowerBoots(runtime, actor, { swing: { strike, toes, yaw, turned = 0, landed, weight, fade }, replaced }) {
  const held = landed ? weight * fade : fade;
  for (const side of ['Left', 'Right']) {
    const striking = side === strike.foot;
    if (striking || !replaced) placeBoot(runtime, actor, { side, target: worldFromBody(actor, toes[side]), yaw, turn: striking ? turned : 0, weight: held });
  }
}

function followBall(runtime, actor, path) {
  const progress = clamp(path.elapsed / settings.followSeconds, 0, 1), travelled = 1 - (1 - progress) ** 2;
  const target = bootTarget(actor, path, { from: path.point, along: settings.followMetres[path.kind] * travelled });
  target.y += settings.followHeight[path.kind] * travelled;
  placeBoot(runtime, actor, { side: path.side, target, yaw: path.yaw * (1 - progress), weight: 1 - smoothstep(progress, 0, 1) });
}

function bootTarget(actor, { direction, technique, yaw }, { from, along }) {
  const axis = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, actor.heading - yaw);
  return from.clone().addScaledVector(direction, along - settings.contactMetres)
    .addScaledVector(axis, settings.contactAlong[technique]).setY(pose.plantHeight);
}

/* The rig's reach keeps a boot flat and pointing where the body looks. A strike turns it about the ankle by `turn`
   of the way to its yaw, so the reach is asked for the spot that brings the turned toe to the target. The whole leg
   is then blended towards that by `weight`: a reach that has only just begun leaves the leg where it was. */
function placeBoot(runtime, actor, { side, target, yaw = 0, turn = 1, weight }) {
  if (weight <= 0) return;
  const leg = ['UpLeg', 'Leg', 'Foot'].map(part => actor.bones[side + part]), foot = leg.at(-1), free = leg.map(bone => bone.quaternion.clone());
  const world = foot.getWorldQuaternion(new THREE.Quaternion()), toe = actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3());
  toe.sub(foot.getWorldPosition(new THREE.Vector3())).applyQuaternion(world.clone().invert());
  world.slerp(new THREE.Quaternion().setFromAxisAngle(up, actor.heading - yaw), turn);
  const flat = boneOffset(actor, `${side}ToeBase`).applyAxisAngle(up, actor.heading);
  runtime.footIK(actor, side, target.clone().sub(toe.applyQuaternion(world)).add(flat), 1);
  foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  leg.forEach((bone, index) => bone.quaternion.copy(free[index].slerp(bone.quaternion, Math.min(1, weight))));
  actor.model.updateMatrixWorld(true);
}

/* He sinks into the strike a little, and further for a ball that a nearly straight leg would not reach. */
function settleOverBall(actor, { swing, path }) {
  const { settleMetres, bendMetres, holdSeconds, releaseSeconds } = STRIKE_VIEW.support;
  const share = swing.landed ? 1 - smoothstep(path.elapsed, holdSeconds, releaseSeconds) : swing.down;
  if (share <= 0) return;
  const [hip, knee, ankle, toe] = ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map(part => actor.bones[path.side + part].getWorldPosition(new THREE.Vector3()));
  const target = bootTarget(actor, path, { from: path.elapsed < 0 ? path.ball : path.point, along: 0 }), leg = hip.distanceTo(knee) + knee.distanceTo(ankle);
  const away = Math.max(0, target.distanceTo(new THREE.Vector3(hip.x, target.y, hip.z)) - toe.distanceTo(ankle));
  const reached = Math.sqrt(Math.max(0, leg ** 2 - away ** 2)) - boneOffset(actor, `${path.side}ToeBase`).y + target.y;
  actor.model.position.y -= share * clamp(hip.y - reached, settleMetres, bendMetres);
  actor.model.updateMatrixWorld(true);
}

/* The other boot steps in beside the ball from where the stride left it, no faster than a foot can step: with
   little notice it gets only part of the way. */
function plantSupportFoot(runtime, actor, { swing, seen, path }) {
  const { stepSeconds, stepSpeed, holdSeconds, releaseSeconds } = STRIKE_VIEW.support, notice = Math.min(path.notice, stepSeconds);
  // A contact the motor postpones does not send this foot back.
  const stepped = Math.max(seen?.stepped ?? 0, smoothstep(path.elapsed, -notice, 0)), weight = 1 - smoothstep(path.elapsed, holdSeconds, releaseSeconds);
  if (Math.min(stepped, weight) <= 0) return;
  const side = path.side === 'Left' ? 'Right' : 'Left', beside = besideBall(actor, path);
  swing.stepped = stepped;
  swing.stood = seen?.stood ?? drawnToe(actor, seen, side);
  if (path.elapsed < 0) swing.stand = stepTowards(worldFromBody(actor, swing.stood), beside, { stepped, reach: stepSpeed * notice });
  else swing.stand = seen?.stand ?? beside;
  placeBoot(runtime, actor, { side, target: swing.stand, turn: stepped, weight });
}

function stepTowards(from, to, { stepped, reach }) {
  return from.lerp(to, stepped * Math.min(1, reach / Math.max(reach, from.distanceTo(to))));
}

function besideBall(actor, { inward, elapsed, point, ball }) {
  const forward = new THREE.Vector3(Math.sin(actor.heading), 0, Math.cos(actor.heading)), right = new THREE.Vector3(-forward.z, 0, forward.x);
  const { behind, side } = STRIKE_VIEW.support;
  return (elapsed < 0 ? ball : point).clone().addScaledVector(forward, -behind).addScaledVector(right, inward * side).setY(pose.plantHeight);
}

const toeFromBody = (actor, side) => bodyFromWorld(actor, actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()));
// Measured from the grass he stands on: the body sinks into a strike, or gets up into it, and the boot does not.
const standsOn = actor => actor.model.position.clone().setY(0);
const bodyFromWorld = (actor, point) => point.clone().sub(standsOn(actor)).applyAxisAngle(up, -actor.heading);
const worldFromBody = (actor, point) => point.clone().applyAxisAngle(up, actor.heading).add(standsOn(actor));

function wrap(angle) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
