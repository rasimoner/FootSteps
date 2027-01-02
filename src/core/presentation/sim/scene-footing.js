import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import { placeOf, raiseBody, refreshBody } from '../match3d/newview/body-matrices.js';
import { hipStrain, keepBesideHip } from '../match3d/newview/leg-joints.js';
import { kneeWay, legOf, moveToe, reachWithLeg, turnOf } from '../match3d/newview/leg-reach.js';
import { sizeOf } from '../match3d/newview/rig.js';
import { STANDING_TOE } from '../match3d/newview/standing-foot.js';
import { bendToes, layToes, raisedHeel } from './scene-boot.js';
import { fallsOnLeg, landsOnBall, outFromUnder, takeLegOffBall } from './scene-ball-clearance.js';
import { takeClaims } from './scene-boot-claims.js';
import { leaveLastPose, rememberPose } from './scene-last-pose.js';
import { isOffHisFeet } from './scene-off-feet.js';
import { beginStep, clearanceOf, heightOver, moveStep, shiftAhead } from './scene-footing-step.js';
import { paceOfJoints, pushOfJoints, secondsToSwing } from './scene-boot-pace.js';
import { comeDown, isTooFast, plantAt } from './scene-plant.js';
import { standingBoot, stretchOf } from './scene-leg-stretch.js';
import { steadyKnee } from './scene-knee-pace.js';

const { footing: settings, pace } = FOOTING, { lungeMetres, leanMetres, leanSpeed } = DRIBBLE_VIEW.touch, SIDES = ['Left', 'Right'], { clamp, degToRad } = THREE.MathUtils;
const otherSide = { Left: 'Right', Right: 'Left' }, upright = { depth: 0, pace: 0 }, NO_LEAN = new THREE.Vector3();

/* The boots as they are drawn. Whatever the run, a turn or a reach for the ball asks of them, a boot that is on the
   grass stays exactly where it came down until it is lifted, and one that is moved is in the air. A boot the strike has
   taken is left as it is: while he `swings` the one it has moved, just after the contact the one that `follows` the ball. */
export function keepFooting(actor, { seconds, swings, follows, ball, falls }) {
  if (seconds > settings.longestGapSeconds || isElsewhere(actor)) forgetFooting(actor);
  actor.sceneBound = {};
  if (isOffHisFeet(actor)) return leaveFooting(actor, seconds);
  Object.assign(actor, { sceneLeaving: null, sceneFootedFor: actor.sceneFootedFor + seconds });
  const moment = readMoment(actor, { seconds, swings, follows, ball, falls }), { sides, claims, wanted } = moment;
  for (const side of sides) if (claims[side] > 0) actor.sceneBound[side] = { toe: wanted[side].toe, claim: claims[side] };
  for (const side of byNeed(moment)) if (hasToGo(moment, side)) liftBoot(moment, side);
  const drawn = Object.fromEntries(sides.map(side => [side, actor.scenePlants[side] ? standStill(moment, side) : goOn(moment, side)]));
  settleHips(actor, drawn, seconds);
  for (const side of sides) placeBoot(moment, side, drawn[side]);
  countFlight(actor, seconds);
  actor.sceneFooted = placesOf(actor, 'toe');
  actor.sceneFollowed = follows;
}

function countFlight({ sceneUpFor, scenePlants }, seconds) {
  for (const side of SIDES) sceneUpFor[side] = scenePlants[side] ? 0 : sceneUpFor[side] + seconds;
}

function readMoment(actor, { seconds, swings, follows, ball, falls }) {
  const { claims, ended, begun } = takeClaims(actor), moved = SIDES.filter(side => side === follows || ended.includes(side) || isMoved(actor, side));
  const sides = SIDES.filter(side => side !== follows && !(swings && moved.includes(side))), wanted = Object.fromEntries(SIDES.map(side => [side, wantedBoot(actor, side)]));
  for (const side of sides) if (!(claims[side] > 0)) wanted[side].toe = outFromUnder(actor, side, { ...wanted[side], falls });
  const moment = { actor, seconds, sides, wanted, claims, ball, falls, turning: turnRate(actor, seconds) };
  takeBack(moment, moved);
  for (const side of begun) if (actor.sceneSteps[side]) actor.sceneSteps[side] = { ...beginStep({ from: nextPlace(actor, side, seconds), wanted: wanted[side], turn: 0 }), toe: actor.sceneSteps[side].toe };
  return moment;
}

// He goes on from where a boot really is once something else has moved it, or has let go of it. One that was dragged is lifted.
function takeBack(moment, moved) {
  const { actor, sides } = moment, dragged = moved.filter(side => isDragged(actor, side, actor.sceneFooted));
  for (const side of moved) { delete actor.scenePlants[side]; delete actor.sceneSteps[side]; }
  for (const side of sides) if (!actor.scenePlants[side] && !actor.sceneSteps[side]) startFrom(moment, side);
  for (const side of dragged) if (sides.includes(side) && actor.scenePlants[side]) liftBoot(moment, side);
}

// Where a boot gets to by itself until the next picture, as fast as it was going.
const nextPlace = ({ sceneSteps, sceneBootPace, vel }, side, seconds) => sceneBootPace ? sceneSteps[side].toe.clone().addScaledVector(vel, seconds).addScaledVector(sceneBootPace[side], seconds) : sceneSteps[side].toe;

// A kick-off or a restart has put him in another place: his boots do not follow him there over the grass.
const isElsewhere = ({ sceneBoots, pos }) => !!sceneBoots && SIDES.some(side => Math.hypot(sceneBoots[side].x - pos.x, sceneBoots[side].z - pos.z) > settings.elsewhereMetres);

const isMoved = ({ sceneFooted, sceneBoots }, side) => !!sceneFooted && sceneBoots?.[side].distanceTo(sceneFooted[side]) > settings.movedMetres;

// The next picture has nothing to go on from.
export function forgetFooting(actor) {
  Object.assign(actor, { scenePlants: {}, sceneSteps: {}, sceneFootingSink: upright, sceneLean: null, sceneBoots: null, sceneBootPace: null, sceneBootPush: null, sceneKnees: null, sceneKneePace: null, sceneKneeAims: {}, sceneSoles: null, sceneFooted: null, sceneLastPose: null, sceneLeaving: null, sceneClaims: {}, sceneClaimed: {}, sceneBound: {}, sceneRoundBall: {}, sceneStanding: [], sceneUpFor: { Left: 0, Right: 0 }, sceneFootedFor: Infinity });
}

// What he does then has its own way with his body. It goes over to that from how the last picture had it.
function leaveFooting(actor, seconds) {
  Object.assign(actor, { scenePlants: {}, sceneSteps: {}, sceneFootingSink: upright, sceneLean: null, sceneFooted: null, sceneFootedFor: 0 });
  for (const side of SIDES) bendToes(actor, side, 0);
  leaveLastPose(actor, seconds);
}

function wantedBoot(actor, side) {
  const { sceneLunge, scenePlants, sceneStandsOn } = actor, { foot, toe } = legOf(actor, side);
  if (sceneLunge?.side === side) return { ...sceneLunge.wanted, heelUp: raisedHeel(sceneLunge.wanted.boot) };
  if (sceneLunge?.stood && !scenePlants[side] && sceneStandsOn !== side) return supportingBoot(actor, side);
  const boot = turnOf(foot, new THREE.Quaternion());
  return { toe: placeOf(toe, new THREE.Vector3()), boot, heelUp: raisedHeel(boot) };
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
  if (!last && toe.y - STANDING_TOE < settings.startHeight) toe.y = STANDING_TOE;
  if (canStandAt(actor, side, { toe, ball })) actor.scenePlants[side] = plantAt(actor, side, { toe });
  else actor.sceneSteps[side] = { ...beginStep({ from: side === actor.sceneFollowed ? wanted[side].toe : toe, wanted: wanted[side], turn: 0 }), toe, swings: true };
}

// That boot is low and slow enough to be put down, and there is no ball under it.
function canStandAt(actor, side, { toe, ball }) {
  const isLow = toe.y - STANDING_TOE < (actor.sceneBoots ? settings.dropHeight : settings.startHeight);
  return isLow && !isTooFast(actor, side) && !(ball && landsOnBall(actor, side, { toe: toe.clone().setY(STANDING_TOE), boot: standingBoot(actor.heading, 0), ball }));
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
  const { actor, wanted, claims, falls } = moment, { target, facing } = actor.scenePlants[side];
  if (claims[side] > 0) return goesToBall(moment, side);
  if (letsGo(moment, side)) return true;
  if (fallsOnLeg(actor, side, { toe: target, boot: standingBoot(facing, 0), falls })) return true;
  // While one boot is at the ball he stands on the other for as long as that leg reaches.
  if (actor.sceneLunge?.side === otherSide[side]) return false;
  if (clearanceOf(actor, wanted[side]) > settings.liftHeight) return !isLate(moment, otherSide[side]) && !hasJustLeft(actor, otherSide[side]);
  return strayed(moment, side) > (actor.scenePlants[otherSide[side]] ? 1 : Infinity);
}

// He stands on the boot he goes to the ball with until the other one is down, if it still gets there in time.
function goesToBall({ actor, wanted, seconds }, side) {
  const { sceneLunge: lunge, scenePlants } = actor, away = (lunge?.side === side ? lunge.toe : wanted[side].toe).distanceTo(scenePlants[side].target);
  if (away <= settings.landMetres) return false;
  return !lunge || lunge.side !== side || !!scenePlants[otherSide[side]] || lunge.left - seconds < secondsToSwing(away, seconds);
}

// The run has him stand on that boot already, and it is still on its way down.
const isLate = ({ actor, wanted }, side) => !actor.scenePlants[side] && clearanceOf(actor, wanted[side]) < settings.landHeight;

// Both his boots do not leave the grass together, as if he sat down in the air.
const hasJustLeft = ({ sceneSteps }, side) => sceneSteps[side]?.age < settings.shortestSeconds;

/* Even on the tip of that boot, and as far down as he gets in this picture, his leg is too short. One he has set far
   ahead of him, and has not stood on yet, comes down as he gets there. */
function outOfReach({ actor, seconds, wanted }, side) {
  const { target, facing } = actor.scenePlants[side];
  if (!stoodOn(actor, side) && actor.vel.dot(target.clone().sub(actor.pos).setY(0)) > 0) return false;
  return hipOver(actor, side, { toe: target, facing, heelUp: Math.max(wanted[side].heelUp, highestHeel(actor, side, seconds)) }) > nextSink(actor, settings.sinkMetres, seconds).depth;
}

// How far up the heel of a boot that stands gets until the next picture.
function highestHeel({ sceneSoles }, side, seconds) {
  const steepest = degToRad(settings.steepestHeelDegrees);
  return sceneSoles ? Math.min(steepest, Math.max(0, raisedHeel(sceneSoles[side])) + settings.bootTurnSpeed * seconds) : steepest;
}

// The leg does not get there, or his hip does not let it, or has hardly let it in the last picture.
const letsGo = (moment, side) => moment.actor.scenePlants[side].isMissed || outOfReach(moment, side) || isDragged(moment.actor, side) || strainOf(moment.actor, side, moment.actor.scenePlants[side]) >= 1;

// In the last picture his hip or his ankle has not let a boot that was down stay where it stood.
const isDragged = ({ scenePlants, sceneBoots }, side, places = sceneBoots) => !!places && scenePlants[side]?.clear === 0 && awayFrom(scenePlants[side], places[side]) > settings.draggedMetres;

const stoodOn = ({ scenePlants, sceneBoots }, side) => !!sceneBoots && scenePlants[side].clear === 0 && awayFrom(scenePlants[side], sceneBoots[side]) <= settings.draggedMetres;

const awayFrom = ({ target }, { x, z }) => Math.hypot(x - target.x, z - target.z);

function liftBoot({ actor, wanted }, side) {
  const { target, facing } = actor.scenePlants[side];
  delete actor.scenePlants[side];
  actor.sceneSteps[side] = beginStep({ from: target, wanted: wanted[side], turn: wrap(facing - actor.heading) });
}

function standStill({ actor, seconds, wanted }, side) {
  const plant = actor.scenePlants[side];
  // It glides no further to the side than his hip lets the leg go.
  if (plant.glides && strainOf(actor, side, plant) > settings.easyStrain) plant.glides = null;
  comeDown(plant, seconds);
  return { toe: plant.target, facing: plant.facing, heelUp: Math.max(0, wanted[side].heelUp), stands: true };
}

// The step he is in, from where the boot is and as fast as it goes, whatever his joints or the ball have made of it.
function takeUp({ sceneSteps, sceneBoots, sceneBootPace, sceneBootPush }, side) {
  const step = Object.assign(sceneSteps[side], { side, pace: sceneBootPace?.[side], push: sceneBootPush?.[side] });
  if (sceneBoots) step.toe.copy(sceneBoots[side]);
  return step;
}

function goOn(moment, side) {
  const { actor, wanted, ball } = moment, step = moveStep(takeUp(actor, side), { ...moment, wanted: wanted[side], ahead: aheadOfRun(actor, side, { ...wanted[side], falls: moment.falls }), claim: moment.claims[side], ...actor.sceneLunge?.side === side && lungeTo(actor.sceneLunge) });
  const spot = step.lands && spotToLand(actor, side, { step, ball });
  if (!spot) return step;
  delete actor.sceneSteps[side];
  actor.scenePlants[side] = spot;
  return { ...step, toe: spot.target };
}

// A boot that goes to the ball is there in time. In a trick it goes round it or up with it, and has a place for every picture.
const lungeTo = ({ toe, left, hasOwnWay }) => ({ fastest: settings.touchSpeed, meets: hasOwnWay ? null : { place: toe, left } });

/* Where the step ends, or nearer to him, or beside the ball that lies there: no boot comes down on a ball, or where his hip
   does not go. */
function spotToLand(actor, side, { step: { toe, facing, boot }, ball }) {
  const beside = actor.sceneBoots ? [actor.sceneBoots[side]] : [], isNear = place => place.distanceTo(toe) <= settings.landsAsideMetres, nearer = toe.clone().add(backBesideHip(actor, side, { toe, boot: standingBoot(facing, 0) }));
  const free = [toe, nearer, ...beside].filter(isNear).find(place => !(ball && landsOnBall(actor, side, { toe: place.clone().setY(STANDING_TOE), boot, ball })) && strainOf(actor, side, { target: place, facing }) < 1);
  return free && plantAt(actor, side, { toe: free, facing });
}

// How far beside the spot the run has for it a boot is put down, no further than his hip lets it go with ease, and not under a
// ball that comes down there.
function aheadOfRun(actor, side, { toe, boot, falls }) {
  const spot = toe.clone().add(shiftAhead(actor)), eased = spot.clone().add(backBesideHip(actor, side, { toe: spot, boot }));
  return outFromUnder(actor, side, { toe: eased, boot, falls }).clone().sub(toe);
}

// How far a boot has to be brought in for his hip to let the leg stand there with ease.
function backBesideHip(actor, side, { toe, boot }) {
  const { hip, ankle } = stretchOf(actor, side, { toe, boot }), way = ankle.sub(hip);
  return keepBesideHip(way.clone(), { side, pelvis: turnOf(actor.bones.Hips, new THREE.Quaternion()), share: settings.easyStrain }).sub(way);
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

function placeBoot(moment, side, drawn) {
  const { actor, seconds, ball, claims } = moment, { facing, heelUp, stands } = drawn, boot = turnedBoot(actor, side, { boot: drawn.boot ?? standingBoot(facing, heelUp), seconds });
  const lowest = heightOver(actor, side, { boot, clear: stands ? drawn.toe.y - STANDING_TOE : clearInTheAir(actor, side, claims[side]) }), toe = drawn.toe.clone().setY(stands ? lowest : Math.max(drawn.toe.y, lowest));
  reachWithLeg(actor, side, { toe, boot, poleWant: kneeWay(actor, side), stays: Math.max(0, 1 - actor.sceneFootedFor / settings.kneeSeconds) });
  if (isUp(actor)) steadyKnee(actor, side, { toe, boot, seconds, gives: stands || claims[side] > 0 ? 0 : pace.bootGives, isReached: true });
  if (stands) keepWhereItStands(actor, side, toe);
  else keepInTheAir(actor, side, lowest);
  layToes(actor, side);
  if (ball && !stands) goRoundBall(moment, side);
}

/* A boot his leg does not get to any more goes in the next picture, and is off the grass already: he does not drag it along.
   One who still lies there pulls his legs in as he gets up. */
function keepWhereItStands(actor, side, toe) {
  const plant = actor.scenePlants[side];
  plant.isMissed = isUp(actor) && isShort(actor, side, toe);
  if (plant.isMissed) keepInTheAir(actor, side, toe.y + pace.glideHeight);
}

const isShort = (actor, side, toe) => awayFrom({ target: toe }, placeOf(legOf(actor, side).toe, new THREE.Vector3())) > settings.draggedMetres;

// One who gets up off the grass has his knees where his hips still let them be.
const isUp = actor => placeOf(actor.bones.Hips, new THREE.Vector3()).y >= pace.uprightHips * sizeOf(actor);

// How far its sole is off the grass at least. What a boot has to do at the ball may take it down to the grass.
function clearInTheAir({ sceneLunge }, side, claim) {
  const lowest = sceneLunge?.side === side ? sceneLunge.toe.y - STANDING_TOE : 0;
  return claim > 0 ? clamp(lowest, 0, pace.glideHeight) : pace.glideHeight;
}

// Where his hip has brought a boot in, it may have come down with it: it does not drag along the grass.
function keepInTheAir(actor, side, lowest) {
  const toe = placeOf(actor.bones[`${side}ToeBase`], new THREE.Vector3());
  if (toe.y < lowest) moveToe(actor, side, toe.setY(lowest));
}

// A boot that comes down is laid onto the grass more softly than one is turned in the air.
function turnedBoot({ sceneSoles, scenePlants }, side, { boot, seconds }) {
  const last = sceneSoles?.[side], plant = scenePlants[side];
  if (!last) return boot;
  if (plant && last.angleTo(boot) < settings.landRadians) plant.isLaid = true;
  return last.rotateTowards(boot, (plant && !plant.isLaid ? pace.layingSpeed : settings.bootTurnSpeed) * seconds);
}

// A strike or a poke has its own place beside the ball for the boot he stands on.
function goRoundBall({ actor, seconds, ball, claims }, side) {
  if (claims[side] > 0 && actor.sceneLunge?.side !== side) return;
  const toe = takeLegOffBall(actor, side, { ball, seconds });
  if (toe) actor.sceneSteps[side]?.toe.copy(toe);
}

// Where the picture has his boots, whoever put them there.
export function rememberLegs(actor, seconds) {
  const boots = placesOf(actor, 'toe'), knees = placesOf(actor, 'lower'), pace = paceOfJoints(actor, { before: actor.sceneBoots, now: boots }, seconds);
  Object.assign(actor, { sceneBootPush: pushOfJoints(actor.sceneBootPace, pace), sceneBootPace: pace, sceneBoots: boots, sceneKneePace: paceOfJoints(actor, { before: actor.sceneKnees, now: knees }, seconds), sceneKnees: knees });
  actor.sceneSoles = Object.fromEntries(SIDES.map(side => [side, turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion())]));
  rememberPose(actor);
}

const placesOf = (actor, part) => ({ Left: placeOf(legOf(actor, 'Left')[part], new THREE.Vector3()), Right: placeOf(legOf(actor, 'Right')[part], new THREE.Vector3()) });

function wrap(angle) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }
