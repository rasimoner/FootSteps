import * as THREE from 'three';
import DRIBBLE_VIEW from '../../../data/match-sim-dribble-view.json';
import FOOTING from '../../../data/match-sim-footing.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { standingSkill } from '../../sim/carry-skill-data.js';
import { arrivalOf, rollsOntoBoot, stopArriving } from './scene-ball-arrival.js';
import { bendWay, holdBack, rollBack, settleDown } from './scene-ball-return.js';
import { wrap } from './scene-body-heading.js';
import { secondsToSwing } from './scene-boot-pace.js';
import { carrierPath } from './scene-carrier-path.js';
import { ballGap, drawnLeg } from './scene-leg-shape.js';
import { isOffHisFeet } from './scene-off-feet.js';
import { leavesBall } from './scene-running-moves.js';
import { rolled, rollOn } from './scene-rolling-ball.js';
import { keepTouch, liesWell, planTouch, spotAhead, velocityAfter } from './scene-touch-plan.js';

const { settle, touch: limits, clearance, carry: { slowSpeed } } = DRIBBLE_VIEW, { radius } = MATCH_SIM_DATA.ball, SIDES = ['Left', 'Right'], otherSide = { Left: 'Right', Right: 'Left' };

/* The ball as it is drawn at somebody's feet. The motor keeps it on a spot ahead of him and slides it there when he
   turns; here it rolls straight on until a drawn boot is really at it, and that boot sends it another way. Once it is
   played away the two balls come together again. Nothing of this goes back to the motor. */
export function createDribbleBall() {
  let ball = null;
  return {
    follow(frame, { seconds, actors }) {
      const motor = new THREE.Vector3().copy(frame.ball.position), carrier = carrierAt(frame);
      if (!ball || seconds > FOOTING.footing.longestGapSeconds || carrier?.relocated || isElsewhere(ball, motor, seconds)) ball = restart(motor, (carrier ?? frame.ball).velocity);
      if (seconds > 0) moveOn(ball, { frame, carrier, actors, motor, seconds });
      Object.assign(ball, { motor, seconds });
      return { ...frame, ball: { ...frame.ball, struckAt: frame.ball.position, position: { ...ball.position }, ...carrier && { boot: bootAtBall(ball, carrier, frame.physicsTime), stepsDown: takeStep(ball), carrierHeading: { playerId: carrier.id, heading: ball.path?.heading } } } };
    },
    // Once everybody is drawn: a boot that is at the ball plays it, and it lies off the boots that stand on the grass.
    meet(frame, actors) {
      if (ball.touch) meetBoot(ball, actors, frame.physicsTime);
      if (rollsFree(frame)) goRoundBoots(ball, actors);
      return { ...frame, ball: { ...frame.ball, position: { ...ball.position } } };
    },
  };
}

// Shown for the first time, or after a cut, it is where the motor has it, and at somebody's feet it goes along with him.
const restart = (motor, { x, z }) => ({ position: motor.clone(), velocity: new THREE.Vector3(x, 0, z), motor, touch: null, gap: Infinity, held: null, stepsDown: null, carrierId: null, hastens: false });

// Nobody kicks a ball this far in one picture.
const isElsewhere = ({ motor: before }, motor, seconds) => before.distanceTo(motor) > settle.jumpMetres + settle.jumpSpeed * seconds;

function moveOn(ball, { frame, carrier, actors, motor, seconds }) {
  const taken = secondsToTaking(frame, carrier);
  if (taken == null && ball.hastens && !isLeftBehind(frame)) stopHastening(ball, { carrier, motor, seconds });
  if (carrier && ball.carrierId !== carrier.id) takeOver(ball, { carrier, motor, actor: actors.get(carrier.id), time: frame.physicsTime - seconds });
  if (taken != null) hastenToTaker(ball, { motor, seconds, left: taken });
  else if (carrier) rollAlong(ball, { carrier, actor: actors.get(carrier.id), motor, course: frame.ball.course, seconds, time: frame.physicsTime });
  else if (isLeftBehind(frame)) rollBack(ball, { motor, seconds });
  else settleDown(ball, { motor, seconds, left: secondsToStrike(frame) });
}

/* An opponent is about to have his boot on it: until then the drawn ball comes to where the motor has it, so that he takes
   the one everybody sees. The haste it does that with is its own: his boot may be there sooner than anybody could tell, and
   then it goes on no faster than the motor's. */
function hastenToTaker(ball, { motor, seconds, left }) {
  settleDown(ball, { motor, seconds, left });
  ball.hastens = true;
}

/* Whoever has it now, or has kept it after all, has it rolling along with him. While it has run away from him the haste is
   not over: the motor's ball comes back to him in a leap when the opponent gives up, and that is no speed to roll on with. */
function stopHastening(ball, { carrier, motor, seconds }) {
  if (carrier) ball.velocity.set(carrier.velocity.x, 0, carrier.velocity.z);
  else ball.velocity.copy(motor).sub(ball.motor).setY(0).divideScalar(seconds);
  ball.hastens = false;
}

function secondsToTaking({ ball: { touch }, players, physicsTime }, carrier) {
  if (!carrier || !touch || touch.playerId === carrier.id) return null;
  const taker = players.find(({ id }) => id === touch.playerId);
  return taker && taker.teamId !== carrier.teamId ? Math.max(0, touch.time - physicsTime) : null;
}

// A keeper, and whoever is about to strike it, has his own way with the ball.
function carrierAt({ ball, players, phase }) {
  if (phase !== 'playing' || !isAtFeet(ball)) return null;
  return players.find(player => player.id === ball.ownerId && player.slot !== 'GK' && !player.strike && !isApart(player, ball)) ?? null;
}

// A trick or a special pass moves the ball in its own way, and so does whoever has it in his hands or puts it down.
const isAtFeet = ({ heldBy, position, restart, carry, passTechnique }) => heldBy == null && position.y <= radius + settle.airMetres && !restart && !standingSkill(carry) && carry?.skill?.kind !== 'rainbow' && !passTechnique;

// Whose boots it meets on the grass goes for every ball but one that is held, laid down or about to be struck.
const rollsFree = ({ ball: { heldBy, position, restart }, players }) => heldBy == null && !restart && position.y <= radius + settle.airMetres && !players.some(({ strike }) => strike);

// A touch can be too heavy, or he runs on and the ball stays where it is: then it lies where the motor has it.
function isApart({ id, position, velocity: run }, { carry, position: { x, z }, velocity }) {
  const off = { x: x - position.x, z: z - position.z }, speed = Math.hypot(run.x, run.z), along = ({ x, z }) => x * run.x + z * run.z;
  const isPassed = along(off) < -settle.passedMetres * speed && along(velocity) < settle.comesAlong * speed;
  return carry?.playerId === id && (Math.hypot(off.x, off.z) > settle.apartMetres || isPassed);
}

const isLeftBehind = ({ ball, players }) => ball.heldBy == null && players.some(player => player.id === ball.ownerId && !player.strike && isApart(player, ball));

function secondsToStrike({ players, physicsTime }) {
  const strike = players.find(player => player.strike)?.strike;
  return strike?.contactAt == null ? null : Math.max(0, strike.contactAt - physicsTime);
}

/* A pass he can play is met by his own boots. One that comes faster than that, or rolls off from him, he has taken already, if it
   is drawn anywhere near where the motor has it: a boot is there when it arrives, or stops it. One that has gone out to take it
   plays it at once. */
function takeOver(ball, { carrier, motor, actor, time }) {
  const run = new THREE.Vector3(carrier.velocity.x, 0, carrier.velocity.z), { sceneTaking: taking } = actor;
  Object.assign(ball, { carrierId: carrier.id, touch: null, held: null, settling: null });
  if (taking) Object.assign(ball, { velocity: run, touch: { ...takingTouch(taking), rollsOnto: true } });
  else if ((ball.velocity.distanceTo(run) > settle.tamedSpeed || rollsOff(ball, carrier, run)) && ball.position.distanceTo(motor) < settle.lostMetres) ball.touch = { ...takingTouch(arrivalOf(ball, { actor, run, time })), arrives: true };
}

function rollsOff({ position, velocity }, carrier, run) {
  const off = position.clone().sub(carrier.position).setY(0);
  return off.length() > settle.takenMetres && velocity.clone().sub(run).dot(off) > 0;
}

const takingTouch = ({ side, time }) => ({ side, style: 'low', half: limits.dragSeconds, time, hurried: true, takes: true });

function rollAlong(ball, { carrier, actor, motor, course, seconds, time }) {
  const path = carrierPath(actor, carrier, { course, motorBall: motor, ball: { position: ball.position.clone(), velocity: ball.velocity.clone() } });
  if (ball.held) dragAlong(ball, path, { actor, seconds, time });
  if (ball.touch?.arrives && ball.touch.time <= time) stopArriving(ball, { path, seconds, late: time - ball.touch.time });
  else rollOn(ball, seconds);
  ball.position.setY(motor.y);
  ball.path = path;
  if (isDown(actor, ball.lifted) || playsAgain(actor, ball, time)) ball.lifted = null;
  ball.touch = nextTouch(ball, path, { time });
  if (!ball.held && !(isBootOnItsWay(ball, time) && getsThereInTime(ball, { actor, seconds, time }))) comeBack(ball, path, { seconds, time });
}

const isBootOnItsWay = ({ touch }, time) => touch != null && touch.time - time < limits.leadSeconds;

// He may have turned away from it with that boot far off: no leg is there at once, and the ball does not roll on until it is.
function getsThereInTime({ touch, position }, { actor: { sceneBoots }, seconds, time }) {
  return !sceneBoots || secondsToSwing(sceneBoots[touch.side].distanceTo(position), seconds) < Math.max(0, touch.time - time) + limits.lagSeconds;
}

/* A boot plays the ball once, and comes down before it does so again, or goes round it while he stands on the other. On the run it
   hardly gets off its toes. */
const isDown = ({ scenePlants }, side) => !!scenePlants[side];

const playsAgain = ({ scenePlants }, { lifted, playedAt }, time) => !!scenePlants[otherSide[lifted]] && time >= playedAt + limits.againSeconds;

function nextTouch(ball, path, { time }) {
  if (ball.held || leavesBall(path.actor, time)) return null;
  if (isTaking(ball.touch, time)) return takenAt(ball, path, Math.max(0, ball.touch.time - time));
  const last = ball.touch, isDue = last && time <= last.time + limits.lateSeconds && (last.hurried || last.time - time < limits.leadSeconds);
  const kept = isDue && keepTouch(ball, path, { ...last, after: Math.max(0, last.time - time) });
  if (kept) return { ...kept, hurried: last.hurried, time: last.time };
  const planned = planTouch(ball, path);
  return planned && { ...planned, time: time + planned.after };
}

const takenAt = (ball, path, after) => { const met = rolled(ball, after); return { ...ball.touch, met, push: met.clone().sub(path.positionAt(after)).setY(0).normalize() }; };

// The leg he has stretched for an opponent's ball, or a hard pass, goes on until it is there, however far that is.
const isTaking = (touch, time) => !!touch?.takes && time <= touch.time + limits.takingLateSeconds;

/* No leg gets to it, and the motor has it at his feet all the same: it runs after him, bending its way no more than a
   ball on grass does, until he can play it again. Sooner so if he runs away from it, harder until he knows with which boot, and
   softer once that one is on its way. */
function comeBack(ball, path, { seconds, time }) {
  const isBehind = isPassed(ball, path, 0) || !ball.touch && isPassed(ball, path, settle.passesSeconds);
  if (!isBehind && offFrom(path, ball, 0).length() < settle.lostMetres) return;
  if (runsOnto(path, ball)) return holdBack(ball, path, seconds);
  const left = spotAhead(path, 0).sub(ball.position).setY(0), isLost = isBehind && !ball.touch && !leavesBall(path.actor, time), usual = isBootOnItsWay(ball, time) ? settle.awaitedPush : settle.homingPush;
  bendWay(ball, path.velocityAt(0).addScaledVector(left, 1 / settle.homingSeconds), { seconds, hardest: isLost ? settle.leftBehindPush : usual });
}

const offFrom = (path, ball, after) => rolled(ball, after).sub(path.positionAt(after)).setY(0);

// He wants to go the other way. One that no boot is to play he need not have passed yet: soon he will have.
function isPassed(ball, path, after) {
  const off = offFrom(path, ball, after);
  return path.velocityAt(after).length() > slowSpeed && off.dot(path.wanted) < 0 && off.length() >= settle.leftBehindMetres;
}

/* It rolls on in front of him while he runs that way: he gets there, unless it runs away from him faster than he meant it to. One he
   has knocked on is to go far, and is his for as long as it does not leave his way. */
function runsOnto(path, ball) {
  if (!path.runs || path.setsOff) return false;
  const [here, later] = [0, settle.meetsSeconds].map(after => ({ off: offFrom(path, ball, after), run: path.velocityAt(after) }));
  return liesBefore(here) && (path.knocksOn ? liesBefore(later) : later.off.length() < here.off.length());
}

const liesBefore = ({ off, run }) => off.dot(run) > Math.cos(settle.aheadRadians) * off.length() * run.length();

/* A sole on the ball takes it along to where he wants it for as long as he stands on the other boot, and leaves it with a
   last push as soon as it will get there by itself. One it gets ahead of rolls on until the sole has caught up with it. */
function dragAlong(ball, path, { actor, seconds, time }) {
  const { held } = ball, { gap } = ballGap(drawnLeg(actor, held.side), ball.position), isOff = gap > limits.lostMetres;
  const isLast = time >= held.until || !standsWell(actor, otherSide[held.side]) || time >= held.since + limits.holdSeconds && path.steady && liesWell(ball, path, held.half);
  if (gap <= limits.slipMetres) ball.velocity.lerp(velocityAfter({ ...held, met: ball.position, velocity: ball.velocity, path, after: 0 }), isLast ? 1 : Math.min(1, seconds / limits.easeSeconds));
  if (isOff || isLast) Object.assign(ball, { held: null, playedAt: time });
}

// His weight is on the other boot, and his body has not turned far away from it.
const standsWell = ({ scenePlants, heading }, side) => !!scenePlants[side] && Math.abs(wrap(heading - scenePlants[side].facing)) < limits.sole.farthestTurn;

/* A boot that stands on the grass stays there, and one that slides over it takes the ball along: the ball goes round both.
   Out of the way of one it can come up against another, when two men have a boot at it. */
function goRoundBoots(ball, actors) {
  const near = [...actors.values()].filter(actor => !actor.offPitch && actor.sceneStanding && actor.pos.distanceTo(ball.position) <= clearance.nearMetres);
  const legs = near.flatMap(actor => SIDES.filter(side => actor.scenePlants[side] || actor.sceneStanding.includes(side) || isOffHisFeet(actor)).map(side => ({ ...drawnLeg(actor, side), isInTheWay: ball.carrierId != null && actor.id !== ball.carrierId })));
  for (let round = 0; round < clearance.rounds; round++) if (!legs.reduce((moved, leg) => goRoundLeg(ball, leg) || moved, false)) return;
}

function goRoundLeg(ball, leg) {
  const { gap, away } = ballGap(leg, ball.position), out = away.setY(0).negate();
  if (gap >= 0 || out.lengthSq() === 0) return false;
  ball.position.addScaledVector(out.normalize(), -gap);
  const into = Math.max(0, -ball.velocity.dot(out));
  if (leg.isInTheWay && ball.path?.runs) rollPast(ball, out, into);
  else ball.velocity.addScaledVector(out, into);
  return true;
}

/* An opponent's leg that he runs past with the ball, and that has not taken it off him: it rolls round that leg, on the side on which
   it does so already, and goes on. Stopped there it would be left behind while the match has it at his feet. */
function rollPast({ position, velocity, motor, seconds }, out, into) {
  const past = new THREE.Vector3(-out.z, 0, out.x), side = Math.sign(past.dot(velocity) || past.dot(motor.clone().sub(position))) || 1;
  position.addScaledVector(past, side * into * seconds / clearance.rounds);
  velocity.multiplyScalar(1 - clearance.rubShare * Math.min(1, into * seconds / radius));
}

// What the boot that plays the ball has to know: where it is going, and how much of the way it should have made.
function bootAtBall({ touch, held, path, position }, carrier, time) {
  if (held) return { playerId: carrier.id, side: held.side, style: 'sole', push: held.push, met: position.clone(), left: 0, share: 1 };
  if (!touch) return null;
  const after = Math.max(0, touch.time - time), met = touch.met.clone().sub(path.positionAt(after)).add(path.positionAt(0));
  return { playerId: carrier.id, side: touch.side, style: touch.style, push: touch.push, time: touch.time, hurried: touch.hurried, met, left: after, share: THREE.MathUtils.clamp(1 - (after - limits.arrivesSeconds) / limits.leadSeconds, 0, 1) };
}

// Which boot has met the ball in the last picture, and goes on with the step it was in.
function takeStep(ball) {
  const { stepsDown } = ball;
  ball.stepsDown = null;
  return stepsDown;
}

/* The moment of the touch has come: a boot that is at the ball sends it away. One that has got there a little sooner does so as
   soon as it comes no nearer. */
function meetBoot(ball, actors, time) {
  const { touch, path, gap: before } = ball, actor = actors.get(ball.carrierId);
  if (!actor || time < touch.time - limits.earlySeconds) return;
  const between = ballGap(drawnLeg(actor, touch.side), ball.position), comesNearer = before - between.gap > limits.closingSpeed * ball.seconds;
  ball.gap = between.gap;
  if (comesNearer && time < touch.time - limits.dueSeconds || !isAtBall(ball, between, before)) return;
  ball.velocity.copy(velocityAfter({ ...touch, met: ball.position, velocity: ball.velocity, path, after: 0 }));
  if (touch.style === 'sole' && standsWell(actor, otherSide[touch.side])) ball.held = { ...touch, since: time, until: time + limits.dragSeconds };
  else ball.stepsDown = path.runs && touch.style === 'low' ? touch.side : null;
  Object.assign(ball, { touch: null, gap: Infinity, lifted: touch.side, playedAt: time });
}

// It is there, or was a picture ago while it still came nearer, and has hardly gone on since.
const isAtBall = (ball, between, before) => reachesBall(ball, between) || before <= limits.gapMetres && between.gap <= limits.slipMetres;

const reachesBall = (ball, between) => ball.touch.rollsOnto ? rollsOntoBoot(ball, between, ball.seconds) : between.gap <= limits.gapMetres;
