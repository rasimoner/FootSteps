import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';
import { kneeWay, reachWithLeg, turnOf } from '../match3d/newview/leg-reach.js';
import { boneOffset, sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { bendToes, layToes, raisedHeel } from './scene-boot.js';
import { takeClaims } from './scene-boot-claims.js';
import { isOffHisFeet } from './scene-off-feet.js';
import { beginStep, clearanceOf, moveStep, shiftAhead } from './scene-footing-step.js';

const { footing: settings } = FOOTING, SIDES = ['Left', 'Right'], { clamp, degToRad } = THREE.MathUtils;
const LEG_BONES = SIDES.flatMap(side => ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map(part => side + part));
const otherSide = { Left: 'Right', Right: 'Left' }, up = new THREE.Vector3(0, 1, 0), upright = { depth: 0, pace: 0 }, across = new THREE.Vector3(1, 0, 0);

/* The boots as they are drawn. Whatever the run, a turn or a reach for the ball asks of them, a boot that is on the
   grass stays exactly where it came down until it is lifted, and one that is moved is in the air. A boot the strike has
   taken is left as it is: while he `swings` the one it has moved, just after the contact the one that `follows` the ball. */
export function keepFooting(actor, { seconds, swings, follows }) {
  if (seconds > settings.longestGapSeconds || isElsewhere(actor)) forgetFooting(actor);
  if (isOffHisFeet(actor)) return leaveFooting(actor, seconds);
  actor.sceneLeaving = null;
  const moment = readMoment(actor, { seconds, swings, follows }), { sides } = moment;
  for (const side of byNeed(moment)) if (hasToGo(moment, side)) liftBoot(moment, side);
  const drawn = Object.fromEntries(sides.map(side => [side, actor.scenePlants[side] ? standStill(moment, side) : goOn(moment, side)]));
  settleHips(actor, drawn, seconds);
  for (const side of sides) placeBoot(moment, side, drawn[side]);
  actor.sceneFooted = bootsOf(actor);
  actor.sceneFollowed = follows;
}

// He goes on from where a boot really is once something else has moved it, or has let go of it.
function readMoment(actor, { seconds, swings, follows }) {
  const { claims, ended, begun } = takeClaims(actor), moved = SIDES.filter(side => side === follows || ended.includes(side) || isMoved(actor, side));
  const sides = SIDES.filter(side => side !== follows && !(swings && moved.includes(side))), wanted = Object.fromEntries(SIDES.map(side => [side, wantedBoot(actor, side)]));
  const moment = { actor, seconds, sides, wanted, claims, turning: turnRate(actor, seconds) };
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
  Object.assign(actor, { scenePlants: {}, sceneSteps: {}, sceneFootingSink: upright, sceneBoots: null, sceneSoles: null, sceneFooted: null, sceneLegs: null, sceneLeaving: null, sceneClaims: {}, sceneClaimed: {} });
}

// What he does then has its own way with his legs. They go over to it from how the last picture had them.
function leaveFooting(actor, seconds) {
  const { age, from } = actor.sceneLeaving ?? { age: 0, from: actor.sceneLegs };
  actor.scenePlants = {}; actor.sceneSteps = {}; actor.sceneFootingSink = upright; actor.sceneFooted = null;
  actor.sceneLeaving = { age: age + seconds, from };
  for (const side of SIDES) bendToes(actor, side, 0);
  const left = 1 - THREE.MathUtils.smoothstep(age + seconds, 0, settings.leaveSeconds);
  if (!from || left <= 0) return;
  for (const [name, turn] of from) actor.bones[name].quaternion.slerp(turn, left);
  actor.model.updateMatrixWorld(true);
}

function wantedBoot(actor, side) {
  const boot = turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion());
  return { toe: actor.bones[`${side}ToeBase`].getWorldPosition(new THREE.Vector3()), boot, heelUp: raisedHeel(boot) };
}

function turnRate(actor, seconds) {
  const before = actor.sceneFootingHeading ?? actor.heading;
  actor.sceneFootingHeading = actor.heading;
  return seconds > 0 ? wrap(actor.heading - before) / seconds : 0;
}

// He goes on from where the last picture had him, and with the swing he was in; without one he stands where the run has
// him.
function startFrom({ actor, wanted }, side) {
  const last = actor.sceneBoots?.[side], toe = (last ?? wanted[side].toe).clone();
  if (!last && toe.y - STANDING_TOE < settings.landHeight) toe.y = STANDING_TOE;
  if (toe.y - STANDING_TOE < (last ? settings.dropHeight : settings.landHeight)) actor.scenePlants[side] = { target: toe, facing: actor.heading };
  else actor.sceneSteps[side] = { ...beginStep({ from: side === actor.sceneFollowed ? wanted[side].toe : toe, wanted: wanted[side], turn: 0 }), toe, swings: true };
}

const byNeed = moment => SIDES.filter(side => moment.actor.scenePlants[side]).toSorted((a, b) => strayed(moment, b) - strayed(moment, a));

/* How badly a boot stands for the way he stands now, 1 being as far off as it may. */
function strayed({ actor, wanted }, side) {
  const plant = actor.scenePlants[side];
  return Math.max(Math.hypot(plant.target.x - wanted[side].toe.x, plant.target.z - wanted[side].toe.z) / (settings.strayMetres * sizeOf(actor)), Math.abs(wrap(actor.heading - plant.facing)) / settings.strayRadians);
}

function hasToGo(moment, side) {
  const { actor, wanted, claims } = moment;
  if (claims[side] > 0) return wanted[side].toe.distanceTo(actor.scenePlants[side].target) > settings.landMetres;
  if (clearanceOf(actor, wanted[side]) > settings.liftHeight) return true;
  if (outOfReach(moment, side)) return true;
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
  const { actor, wanted } = moment, step = moveStep(actor.sceneSteps[side], { ...moment, wanted: wanted[side], ahead: shiftAhead(actor), claim: moment.claims[side] });
  if (step.lands) {
    delete actor.sceneSteps[side];
    actor.scenePlants[side] = { target: step.toe.clone(), facing: step.facing };
  }
  return step;
}

// Quickly at first, and softly onto the grass.
function comeDown(height, seconds) {
  const left = height - STANDING_TOE, pace = clamp(Math.abs(left) / settings.settleSeconds, settings.touchdownSpeed, settings.settleSpeed) * seconds;
  return clamp(STANDING_TOE, height - pace, height + pace);
}

/* He comes down onto the boots he stands on as far as their legs need it, and gets up again as smoothly. */
function settleHips(actor, drawn, seconds) {
  const standing = SIDES.filter(side => drawn[side]?.stands);
  const needed = Math.max(0, ...standing.map(side => { drawn[side].heelUp = rolledHeel(actor, side, drawn[side]); return hipOver(actor, side, drawn[side]); }));
  actor.sceneFootingSink = nextSink(actor, Math.min(needed, settings.sinkMetres), seconds);
  if (actor.sceneFootingSink.depth <= 0) return;
  actor.model.position.y -= actor.sceneFootingSink.depth;
  actor.model.updateMatrixWorld(true);
}

// His weight neither starts nor stops coming down at once.
function nextSink(actor, wanted, seconds) {
  const { depth, pace } = actor.sceneFootingSink, { sinkSpeed, sinkSeconds, sinkAcceleration } = settings;
  const next = clamp(clamp((wanted - depth) / Math.max(sinkSeconds, seconds), -sinkSpeed, sinkSpeed), pace - sinkAcceleration * seconds, pace + sinkAcceleration * seconds);
  return { depth: Math.max(0, depth + next * seconds), pace: next };
}

// A leg that is nearly at full stretch behind him brings the heel up before it lets go.
function rolledHeel(actor, side, boot) {
  const over = hipOver(actor, side, boot);
  if (over <= 0) return boot.heelUp;
  return Math.min(degToRad(settings.steepestHeelDegrees), boot.heelUp + Math.asin(Math.min(1, over / (settings.heelMetres * sizeOf(actor)))));
}

// How far the hip is above the height from which the leg still reaches that boot.
function hipOver(actor, side, { toe, facing, heelUp }) {
  const [hip, knee, foot] = ['UpLeg', 'Leg', 'Foot'].map(part => new THREE.Vector3().setFromMatrixPosition(actor.bones[side + part].matrixWorld));
  const ankle = boneOffset(actor, `${side}ToeBase`).applyQuaternion(standingBoot(facing, heelUp)).negate().add(toe), leg = settings.legShare * (hip.distanceTo(knee) + knee.distanceTo(foot));
  return hip.y - ankle.y - Math.sqrt(Math.max(0, leg ** 2 - (ankle.x - hip.x) ** 2 - (ankle.z - hip.z) ** 2));
}

const standingBoot = (facing, heelUp) => new THREE.Quaternion().setFromAxisAngle(up, facing).multiply(new THREE.Quaternion().setFromAxisAngle(across, heelUp));

function placeBoot({ actor, seconds }, side, { toe, facing, heelUp, clear = 0, boot = standingBoot(facing, heelUp) }) {
  if (actor.sceneSoles) boot = actor.sceneSoles[side].rotateTowards(boot, settings.bootTurnSpeed * seconds);
  const ankle = boneOffset(actor, `${side}ToeBase`).applyQuaternion(boot).negate().add(toe), lowest = clear + settings.ankleMetres * sizeOf(actor);
  if (ankle.y < lowest) toe = toe.clone().setY(toe.y + lowest - ankle.y);
  reachWithLeg(actor, side, { toe, boot, poleWant: kneeWay(actor, side) });
  layToes(actor, side, clear);
}

// Where the picture has his boots and how it bends his legs, whoever did that.
export function rememberLegs(actor) {
  actor.sceneBoots = bootsOf(actor);
  actor.sceneSoles = Object.fromEntries(SIDES.map(side => [side, turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion())]));
  actor.sceneLegs = LEG_BONES.map(name => [name, actor.bones[name].quaternion.clone()]);
}

const bootsOf = ({ bones }) => Object.fromEntries(SIDES.map(side => [side, new THREE.Vector3().setFromMatrixPosition(bones[`${side}ToeBase`].matrixWorld)]));

function wrap(angle) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
