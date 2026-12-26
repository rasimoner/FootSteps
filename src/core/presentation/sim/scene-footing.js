import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import { placeOf, raiseBody, refreshBody } from '../match3d/newview/body-matrices.js';
import { hipStrain, keepBesideHip, lowestEdge } from '../match3d/newview/leg-joints.js';
import { kneeWay, reachWithLeg, turnOf } from '../match3d/newview/leg-reach.js';
import { boneOffset, sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { bendToes, layToes, raisedHeel } from './scene-boot.js';
import { fallsOnLeg, landsOnBall, takeLegOffBall } from './scene-ball-clearance.js';
import { takeClaims } from './scene-boot-claims.js';
import { leaveLastPose, rememberPose } from './scene-last-pose.js';
import { isOffHisFeet } from './scene-off-feet.js';
import { beginStep, clearanceOf, moveStep, shiftAhead } from './scene-footing-step.js';

const { footing: settings } = FOOTING, { lungeMetres, leanMetres, leanSpeed } = DRIBBLE_VIEW.touch, SIDES = ['Left', 'Right'], { clamp, degToRad } = THREE.MathUtils;
const otherSide = { Left: 'Right', Right: 'Left' }, up = new THREE.Vector3(0, 1, 0), upright = { depth: 0, pace: 0 }, across = new THREE.Vector3(1, 0, 0), NO_LEAN = new THREE.Vector3();

/* The boots as they are drawn. Whatever the run, a turn or a reach for the ball asks of them, a boot that is on the
   grass stays exactly where it came down until it is lifted, and one that is moved is in the air. A boot the strike has
   taken is left as it is: while he `swings` the one it has moved, just after the contact the one that `follows` the ball. */
export function keepFooting(actor, { seconds, swings, follows, ball }) {
  if (seconds > settings.longestGapSeconds || isElsewhere(actor)) forgetFooting(actor);
  if (isOffHisFeet(actor)) return leaveFooting(actor, seconds);
  Object.assign(actor, { sceneLeaving: null, sceneFootedFor: actor.sceneFootedFor + seconds });
  const moment = readMoment(actor, { seconds, swings, follows, ball }), { sides } = moment;
  for (const side of byNeed(moment)) if (hasToGo(moment, side)) liftBoot(moment, side);
  const drawn = Object.fromEntries(sides.map(side => [side, actor.scenePlants[side] ? standStill(moment, side) : goOn(moment, side)]));
  settleHips(actor, drawn, seconds);
  for (const side of sides) placeBoot(moment, side, drawn[side]);
  actor.sceneFooted = bootsOf(actor);
  actor.sceneFollowed = follows;
}

// He goes on from where a boot really is once something else has moved it, or has let go of it.
function readMoment(actor, { seconds, swings, follows, ball }) {
  const { claims, ended, begun } = takeClaims(actor), moved = SIDES.filter(side => side === follows || ended.includes(side) || isMoved(actor, side));
  const sides = SIDES.filter(side => side !== follows && !(swings && moved.includes(side))), wanted = Object.fromEntries(SIDES.map(side => [side, wantedBoot(actor, side)]));
  const moment = { actor, seconds, sides, wanted, claims, ball, turning: turnRate(actor, seconds) };
  for (const side of moved) { delete actor.scenePlants[side]; delete actor.sceneSteps[side]; }
  for (const side of sides) if (!actor.scenePlants[side] && !actor.sceneSteps[side]) startFrom(moment, side);
  for (const side of begun) if (actor.sceneSteps[side]) actor.sceneSteps[side] = beginStep({ from: actor.sceneSteps[side].toe, wanted: wanted[side], turn: 0 });
  return moment;
}

// A kick-off or a restart has put him in another place: his boots do not follow him there over the grass.
const isElsewhere = ({ sceneBoots, pos }) => !!sceneBoots && SIDES.some(side => Math.hypot(sceneBoots[side].x - pos.x, sceneBoots[side].z - pos.z) > settings.elsewhereMetres);

const isMoved = ({ sceneFooted, sceneBoots }, side) => !!sceneFooted && sceneBoots?.[side].distanceTo(sceneFooted[side]) > settings.movedMetres;

// The next picture has nothing to go on from.
export function forgetFooting(actor) {
  Object.assign(actor, { scenePlants: {}, sceneSteps: {}, sceneFootingSink: upright, sceneLean: null, sceneBoots: null, sceneSoles: null, sceneFooted: null, sceneLastPose: null, sceneLeaving: null, sceneClaims: {}, sceneClaimed: {}, sceneRoundBall: {}, sceneStanding: [], sceneFootedFor: Infinity });
}

// What he does then has its own way with his body. It goes over to that from how the last picture had it.
function leaveFooting(actor, seconds) {
  Object.assign(actor, { scenePlants: {}, sceneSteps: {}, sceneFootingSink: upright, sceneLean: null, sceneFooted: null, sceneFootedFor: 0 });
  for (const side of SIDES) bendToes(actor, side, 0);
  leaveLastPose(actor, seconds);
}

function wantedBoot(actor, side) {
  const { bones, sceneLunge, scenePlants, sceneStandsOn } = actor;
  if (sceneLunge?.side === side) return { ...sceneLunge.wanted, heelUp: raisedHeel(sceneLunge.wanted.boot) };
  if (sceneLunge?.stood && !scenePlants[side] && sceneStandsOn !== side) return supportingBoot(actor, side);
  const boot = turnOf(bones[`${side}Foot`], new THREE.Quaternion());
  return { toe: placeOf(bones[`${side}ToeBase`], new THREE.Vector3()), boot, heelUp: raisedHeel(boot) };
}

// The run has him stand on the very leg that goes to the ball: he takes a short step onto the other one, under his hip.
function supportingBoot(actor, side) {
  const toe = placeOf(actor.bones[`${side}UpLeg`], new THREE.Vector3()).addScaledVector(actor.vel, settings.supportSeconds);
  return { toe: toe.setY(STANDING_TOE), boot: standingBoot(actor.heading, 0), heelUp: 0, supports: true };
}

function turnRate(actor, seconds) {
  const before = actor.sceneFootingHeading ?? actor.heading;
  actor.sceneFootingHeading = actor.heading;
  return seconds > 0 ? wrap(actor.heading - before) / seconds : 0;
}

// He goes on from where the last picture had him, and with the swing he was in; without one he stands where the run has
// him.
function startFrom({ actor, wanted, ball }, side) {
  const last = actor.sceneBoots?.[side], toe = (last ?? wanted[side].toe).clone();
  if (!last && toe.y - STANDING_TOE < settings.landHeight) toe.y = STANDING_TOE;
  const spot = { toe: toe.clone().setY(STANDING_TOE), boot: standingBoot(actor.heading, 0), ball };
  if (toe.y - STANDING_TOE < (last ? settings.dropHeight : settings.landHeight) && !(ball && landsOnBall(actor, side, spot))) actor.scenePlants[side] = { target: toe, facing: actor.heading };
  else actor.sceneSteps[side] = { ...beginStep({ from: side === actor.sceneFollowed ? wanted[side].toe : toe, wanted: wanted[side], turn: 0 }), toe, swings: true };
}

const byNeed = moment => SIDES.filter(side => moment.actor.scenePlants[side]).toSorted((a, b) => strayed(moment, b) - strayed(moment, a));

/* How badly a boot stands for the way he stands now, 1 being as far off as it may. */
function strayed({ actor, wanted }, side) {
  const plant = actor.scenePlants[side];
  return Math.max(Math.hypot(plant.target.x - wanted[side].toe.x, plant.target.z - wanted[side].toe.z) / (settings.strayMetres * sizeOf(actor)), Math.abs(wrap(actor.heading - plant.facing)) / settings.strayRadians, strainOf(actor, side, plant) / settings.easyStrain);
}

// How far to the side the leg goes with which he stands there: past 1 no hip lets it.
function strainOf(actor, side, { target, facing }) {
  const { hip, ankle } = stretchOf(actor, side, { toe: target, facing, heelUp: 0 });
  return hipStrain(ankle.sub(hip), side, turnOf(actor.bones.Hips, new THREE.Quaternion()));
}

function hasToGo(moment, side) {
  const { actor, wanted, claims, ball } = moment, { target, facing } = actor.scenePlants[side];
  if (claims[side] > 0) return wanted[side].toe.distanceTo(target) > settings.landMetres;
  if (letsGo(moment, side)) return true;
  if (ball && fallsOnLeg(actor, side, { toe: target, boot: standingBoot(facing, 0), ball })) return true;
  // While one boot is at the ball he stands on the other for as long as that leg reaches.
  if (actor.sceneLunge?.side === otherSide[side]) return false;
  if (clearanceOf(actor, wanted[side]) > settings.liftHeight) return true;
  return strayed(moment, side) > (actor.scenePlants[otherSide[side]] ? 1 : Infinity);
}

/* Even on the tip of that boot, and as far down as he gets in this picture, his leg is too short. One he has set far
   ahead of him comes down as he gets there. */
function outOfReach({ actor, seconds, wanted }, side) {
  const { target, facing } = actor.scenePlants[side];
  if (actor.vel.dot(target.clone().sub(actor.pos).setY(0)) > 0) return false;
  const heelUp = Math.max(wanted[side].heelUp, degToRad(settings.steepestHeelDegrees));
  return hipOver(actor, side, { toe: target, facing, heelUp }) > nextSink(actor, settings.sinkMetres, seconds).depth;
}

// The leg does not get there, or his hip does not let it.
const letsGo = (moment, side) => outOfReach(moment, side) || isDragged(moment.actor, side) || strainOf(moment.actor, side, moment.actor.scenePlants[side]) >= 1;

// In the last picture his hip or his ankle has not let a boot that was down stay where it stood.
function isDragged({ scenePlants, sceneBoots }, side) {
  const { target } = scenePlants[side];
  return !!sceneBoots && target.y <= STANDING_TOE && Math.hypot(sceneBoots[side].x - target.x, sceneBoots[side].z - target.z) > settings.draggedMetres;
}

function liftBoot({ actor, wanted }, side) {
  const { target, facing } = actor.scenePlants[side];
  delete actor.scenePlants[side];
  actor.sceneSteps[side] = beginStep({ from: target, wanted: wanted[side], turn: wrap(facing - actor.heading) });
}

function standStill({ actor, seconds, wanted }, side) {
  const plant = actor.scenePlants[side];
  plant.target.y = comeDown(plant.target.y, seconds);
  return { toe: plant.target, facing: plant.facing, heelUp: Math.max(0, wanted[side].heelUp), stands: true };
}

function goOn(moment, side) {
  const { actor, wanted, ball } = moment, step = moveStep(actor.sceneSteps[side], { ...moment, wanted: wanted[side], ahead: aheadOfRun(actor, side, wanted[side]), claim: moment.claims[side], ...actor.sceneLunge?.side === side && { pace: settings.touchSpeed } });
  const spot = step.lands && spotToLand(actor, side, { step, ball });
  if (!spot) return step;
  delete actor.sceneSteps[side];
  actor.scenePlants[side] = spot;
  return { ...step, toe: spot.target };
}

/* Where the step ends, or nearer to him, or beside the ball that lies there: no boot comes down on a ball, or where his hip
   does not go. */
function spotToLand(actor, side, { step: { toe, facing, boot }, ball }) {
  const beside = actor.sceneBoots ? [actor.sceneBoots[side]] : [], nearer = toe.clone().add(backBesideHip(actor, side, { toe, boot: standingBoot(facing, 0) }));
  const free = [toe, nearer, ...beside].find(place => !(ball && landsOnBall(actor, side, { toe: place.clone().setY(STANDING_TOE), boot, ball })) && strainOf(actor, side, { target: place, facing }) < 1);
  return free && { target: free.clone(), facing };
}

// How far beside the spot the run has for it a boot is put down, no further than his hip lets it go with ease.
function aheadOfRun(actor, side, { toe, boot }) {
  const ahead = shiftAhead(actor);
  return ahead.add(backBesideHip(actor, side, { toe: toe.clone().add(ahead), boot }));
}

// How far a boot has to be brought in for his hip to let the leg stand there with ease.
function backBesideHip(actor, side, { toe, boot }) {
  const hip = placeOf(actor.bones[`${side}UpLeg`], new THREE.Vector3()), ankle = boneOffset(actor, `${side}ToeBase`).applyQuaternion(boot).negate().add(toe), way = ankle.sub(hip);
  return keepBesideHip(way.clone(), { side, pelvis: turnOf(actor.bones.Hips, new THREE.Quaternion()), share: settings.easyStrain }).sub(way);
}

// Quickly at first, and softly onto the grass.
function comeDown(height, seconds) {
  const left = height - STANDING_TOE, pace = clamp(Math.abs(left) / settings.settleSeconds, settings.touchdownSpeed, settings.settleSpeed) * seconds;
  return clamp(STANDING_TOE, height - pace, height + pace);
}

/* He comes down onto the boots he stands on as far as their legs need it, further into a lunge for the ball, and gets up
   again as smoothly. */
function settleHips(actor, drawn, seconds) {
  const standing = SIDES.filter(side => drawn[side]?.stands), lunge = actor.sceneLunge;
  const needed = Math.max(0, ...standing.map(side => { drawn[side].heelUp = rolledHeel(actor, side, drawn[side]); return hipOver(actor, side, drawn[side]); }));
  const deeper = lunge && drawn[lunge.side] ? Math.min(hipOver(actor, lunge.side, lunge), lungeMetres) : 0;
  leanOver(actor, lunge && drawn[lunge.side] ? leanTo(actor, lunge) : NO_LEAN, seconds);
  actor.sceneFootingSink = nextSink(actor, Math.max(deeper, Math.min(needed, settings.sinkMetres)), seconds);
  raiseBody(actor, -actor.sceneFootingSink.depth);
}

// His hips go to the side a leg is too short for, as far as a lunge takes them.
function leanTo(actor, { side, toe, facing, heelUp }) {
  const { hip, ankle, leg } = stretchOf(actor, side, { toe, facing, heelUp }), way = ankle.clone().sub(hip).setY(0), high = hip.y - ankle.y - actor.sceneFootingSink.depth;
  const short = way.length() - Math.sqrt(Math.max(0, leg ** 2 - high ** 2));
  return way.setLength(clamp(short, 0, leanMetres));
}

function leanOver(actor, wanted, seconds) {
  const last = actor.sceneLean ?? { x: upright, z: upright };
  actor.sceneLean = { x: eased(last.x, wanted.x, { seconds, speed: leanSpeed }), z: eased(last.z, wanted.z, { seconds, speed: leanSpeed }) };
  const { Hips: hips } = actor.bones, shift = new THREE.Vector3(actor.sceneLean.x.depth, 0, actor.sceneLean.z.depth);
  if (shift.x === 0 && shift.z === 0) return;
  hips.position.add(shift.applyQuaternion(turnOf(hips.parent, new THREE.Quaternion()).invert()).divideScalar(sizeOf(actor)));
  refreshBody(actor);
}

// His weight neither starts nor stops coming down at once.
function nextSink(actor, wanted, seconds) {
  const { depth, pace } = eased(actor.sceneFootingSink, wanted, { seconds, speed: settings.sinkSpeed });
  return { depth: Math.max(0, depth), pace };
}

function eased({ depth, pace }, wanted, { seconds, speed }) {
  const { sinkSeconds, sinkAcceleration } = settings;
  const next = clamp(clamp((wanted - depth) / Math.max(sinkSeconds, seconds), -speed, speed), pace - sinkAcceleration * seconds, pace + sinkAcceleration * seconds);
  return { depth: depth + next * seconds, pace: next };
}

// A leg that is nearly at full stretch behind him brings the heel up before it lets go.
function rolledHeel(actor, side, boot) {
  const over = hipOver(actor, side, boot);
  if (over <= 0) return boot.heelUp;
  return Math.min(degToRad(settings.steepestHeelDegrees), boot.heelUp + Math.asin(Math.min(1, over / (settings.heelMetres * sizeOf(actor)))));
}

// How far the hip is above the height from which the leg still reaches that boot.
function hipOver(actor, side, boot) {
  const { hip, ankle, leg } = stretchOf(actor, side, boot);
  return hip.y - ankle.y - Math.sqrt(Math.max(0, leg ** 2 - (ankle.x - hip.x) ** 2 - (ankle.z - hip.z) ** 2));
}

// From where to where that leg has to go, and how long it is.
function stretchOf(actor, side, { toe, facing, heelUp }) {
  const [hip, knee, foot] = ['UpLeg', 'Leg', 'Foot'].map(part => placeOf(actor.bones[side + part], new THREE.Vector3()));
  const ankle = boneOffset(actor, `${side}ToeBase`).applyQuaternion(standingBoot(facing, heelUp)).negate().add(toe);
  return { hip, ankle, leg: settings.legShare * (hip.distanceTo(knee) + knee.distanceTo(foot)) };
}

const standingBoot = (facing, heelUp) => new THREE.Quaternion().setFromAxisAngle(up, facing).multiply(new THREE.Quaternion().setFromAxisAngle(across, heelUp));

function placeBoot({ actor, seconds, ball, claims }, side, { toe, facing, heelUp, stands, clear = 0, boot = standingBoot(facing, heelUp) }) {
  if (actor.sceneSoles) boot = actor.sceneSoles[side].rotateTowards(boot, settings.bootTurnSpeed * seconds);
  const size = sizeOf(actor), ankle = boneOffset(actor, `${side}ToeBase`).applyQuaternion(boot).negate().add(toe), low = clear - Math.min(ankle.y - settings.ankleMetres * size, toe.y + lowestEdge(side, boot) * size);
  if (low > 0) toe = toe.clone().setY(toe.y + low);
  reachWithLeg(actor, side, { toe, boot, poleWant: kneeWay(actor, side), stays: Math.max(0, 1 - actor.sceneFootedFor / settings.kneeSeconds) });
  layToes(actor, side, clear);
  if (ball && !stands) goRoundBall({ actor, seconds, ball, claims }, side);
}

// A strike or a poke has its own place beside the ball for the boot he stands on.
function goRoundBall({ actor, seconds, ball, claims }, side) {
  if (claims[side] > 0 && actor.sceneLunge?.side !== side) return;
  const toe = takeLegOffBall(actor, side, { ball, seconds });
  if (toe) actor.sceneSteps[side]?.toe.copy(toe);
}

// Where the picture has his boots, whoever put them there.
export function rememberLegs(actor) {
  actor.sceneBoots = bootsOf(actor);
  actor.sceneSoles = Object.fromEntries(SIDES.map(side => [side, turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion())]));
  rememberPose(actor);
}

const bootsOf = ({ bones }) => Object.fromEntries(SIDES.map(side => [side, placeOf(bones[`${side}ToeBase`], new THREE.Vector3())]));

function wrap(angle) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
