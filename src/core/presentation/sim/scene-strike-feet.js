import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import STRIKE_VIEW from '../../../data/match-sim-strike-view.json';
import { applyAction, footClearance } from '../match3d/newview/actions.js';
import { roomBelowHips } from '../match3d/newview/standing-foot.js';
import { advanceStrikeSwings, strikeKind } from './scene-strike-swing.js';
import { bendToes, bodyFromWorld, drawnToe, hipAboveStance, keepOffGrass, placeBoot, toeFromBody, worldFromBody } from './scene-boot.js';
import { standBesideBall, supportShare } from './scene-support-foot.js';

const { smoothstep, clamp, degToRad } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), pose = SIM_VIEW_DATA.pose, settings = STRIKE_VIEW.boot;

/* The strike is laid over the run the player is in: the recorded swing first, then the striking boot along the
   ball's path and the other boot beside the ball. Neither the ball nor the player's root moves to make this fit. */
export function poseStrike(runtime, actor, { sample, frame }) {
  const strike = drawnStrike(actor, sample), path = strike && describePath(actor, strike, { frame, velocity: sample.velocity }), seen = strike && lastSwing(actor, strike);
  actor.sceneSwings = advanceStrikeSwings(actor.sceneSwings, strike, { time: frame.physicsTime, speed: Math.hypot(sample.velocity.x, sample.velocity.z),
    way: strike && wayToBall(actor, path, seen) });
  const { current, lowering } = actor.sceneSwings;
  for (const side of ['Left', 'Right']) bendToes(actor, side, 0);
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
  swing.support = standBesideBall(actor, { swing, seen, path });
  settleOverBall(actor, { swing, path });
  if (swing.support) standOn(runtime, actor, { ...swing.support, weight: supportShare(path) });
  if (swing.landed) followBall(runtime, actor, path);
  else swingToBall(runtime, actor, { swing, seen, path });
  for (const side of ['Left', 'Right']) keepOffGrass(runtime, actor, side);
  swing.toes = { Left: toeFromBody(actor, 'Left'), Right: toeFromBody(actor, 'Right') };
}

function standOn(runtime, actor, support) {
  bendToes(actor, support.side, support.heelUp * support.weight);
  placeBoot(runtime, actor, support);
}

function wayToBall(actor, path, seen) {
  return bodyFromWorld(actor, bootTarget(actor, path, { from: path.ball, along: 0 })).distanceTo(drawnToe(actor, seen, path.side));
}

function layOverRun(actor, { name, clipShare, weight, fade }) {
  applyAction(actor.bones, name, clipShare, weight * fade);
  actor.model.updateMatrixWorld(true);
  actor.model.position.y -= footClearance(actor.bones) * weight * fade;
  actor.model.updateMatrixWorld(true);
}

function describePath(actor, strike, { frame, velocity }) {
  const kind = strikeKind(strike), side = strike.foot, ball = new THREE.Vector3().copy(frame.ball.position).setY(0);
  const point = strike.point ? new THREE.Vector3(strike.point.x, 0, strike.point.y) : ball.clone();
  const direction = new THREE.Vector3(strike.target.x, 0, strike.target.y).sub(point).normalize();
  const inward = side === 'Left' ? 1 : -1, bearing = wrap(actor.heading - Math.atan2(direction.x, direction.z));
  const elapsed = strike.contactAt == null ? -Infinity : frame.physicsTime - strike.contactAt;
  return { technique: strike.technique, kind, side, inward, point, recorded: !!strike.point, ball, direction, bearing, elapsed, velocity: new THREE.Vector3().copy(velocity).setY(0), yaw: bootYaw({ technique: strike.technique, inward, bearing }) };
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
function lowerBoots(runtime, actor, { swing: { strike, toes, yaw, turned = 0, landed, weight, fade, grounded }, replaced }) {
  const held = landed ? weight * fade : fade;
  for (const side of ['Left', 'Right']) {
    const striking = side === strike.foot;
    const target = worldFromBody(actor, toes[side]);
    target.y -= grounded * Math.max(0, target.y - pose.plantHeight);
    if (striking || !replaced) placeBoot(runtime, actor, { side, target, yaw, turn: striking ? Math.max(turned, grounded) : 0, weight: held });
    keepOffGrass(runtime, actor, side);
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

/* He sinks into the strike as his weight comes onto the leg he stands on, and further for a ball or a stand that a
   nearly straight leg would not reach. */
function settleOverBall(actor, { swing, path }) {
  const { settleMetres, bendMetres, settledSeconds, loadedSeconds, loadedLegShare } = STRIKE_VIEW.support, { support } = swing, stands = supportShare(path), share = swing.landed ? stands : swing.down;
  const target = bootTarget(actor, path, { from: path.elapsed < 0 ? path.ball : path.point, along: 0 });
  const forBall = share * clamp(hipAboveStance(actor, { side: path.side, target, yaw: path.yaw }), settleMetres, bendMetres);
  const loaded = 1 - (1 - loadedLegShare) * smoothstep(path.elapsed, -settledSeconds, loadedSeconds);
  const forStand = support ? stands * hipAboveStance(actor, { ...support, share: loaded }) : 0;
  actor.model.position.y -= Math.max(0, forBall, Math.min(forStand, roomBelowHips(actor, hipHeight(actor))));
  actor.model.updateMatrixWorld(true);
}

const hipHeight = actor => actor.bones.LeftUpLeg.getWorldPosition(new THREE.Vector3()).add(actor.bones.RightUpLeg.getWorldPosition(new THREE.Vector3())).y / 2;

function wrap(angle) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
