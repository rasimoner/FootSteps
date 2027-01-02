import GOAL_SHOW from '../../../../data/goal-show.json';
import { clearOfGoal } from './goal-obstacles.js';

const { motion } = GOAL_SHOW, { room, sight } = motion;

/* Men who walk and run over the grass once the match stands still: each has a place to go to and a pace, nobody goes faster, stops
   or turns sooner than a man can, and nobody goes through another. A walker is { id, x, z, vx, vz, heading, freeAt, aim }, where `aim` is
   { x, z, pace, vx, vz } or nothing for one who only comes to a stop; `faces` is what he looks at once he stands. `sightLine` is the
   way from the camera to the scorer, which everybody but him leaves. */
export function stepWalkers(walkers, { time, seconds, sightLine = null }) {
  const wanted = walkers.map(walker => wantedVelocity(walker, { walkers, time, sightLine }));
  walkers.forEach((walker, index) => { if (!walker.slide) changePace(walker, wanted[index], { time, seconds }); });
  runIntoNobody(walkers, time);
  for (const walker of walkers) move(walker, { time, seconds });
  keepApart(walkers, { time, seconds });
}

export const isDown = ({ freeAt }, time) => time < freeAt;

function wantedVelocity(walker, scene) {
  if (isDown(walker, scene.time)) return { x: 0, z: 0 };
  const way = walker.aim ? towards(walker, walker.aim) : { x: 0, z: 0 };
  if (!walker.isScorer) stepAside(walker, way, scene);
  if (scene.sightLine && !walker.isScorer) leaveSight(walker, way, scene.sightLine);
  const share = Math.min(1, motion.fastest / (Math.hypot(way.x, way.z) || 1));
  return { x: way.x * share, z: way.z * share };
}

// As fast as he may and still come to a stop there. A place that moves takes its own pace along.
function towards({ x, z }, { x: toX, z: toZ, pace, vx = 0, vz = 0 }) {
  const acrossX = toX - x, acrossZ = toZ - z, distance = Math.hypot(acrossX, acrossZ);
  if (distance < motion.arrivesWithinMetres) return { x: vx, z: vz };
  const speed = Math.min(pace, Math.sqrt(2 * motion.brakesFor * distance));
  return { x: vx + acrossX / distance * speed, z: vz + acrossZ / distance * speed };
}

// Somebody in his way, or too close to him, makes him go round.
function stepAside(walker, way, { walkers }) {
  for (const other of walkers) {
    if (other === walker) continue;
    const x = walker.x - other.x, z = walker.z - other.z, distance = Math.hypot(x, z);
    if (distance >= room.seenMetres || distance === 0) continue;
    const near = Math.max(0, room.metres - distance) / room.metres, side = Math.sign(x * way.z - z * way.x) || 1, isAhead = x * way.x + z * way.z < 0;
    const aside = isAhead ? (1 - distance / room.seenMetres) * room.stepsAside : 0, speed = Math.hypot(way.x, way.z) || 1;
    way.x += x / distance * near * room.stepsAside + side * way.z / speed * aside * Math.min(1, speed);
    way.z += z / distance * near * room.stepsAside - side * way.x / speed * aside * Math.min(1, speed);
  }
}

/* The line from the camera to the scorer is narrow at the camera and as wide as he is at his end. Whoever is in it, or about to be,
   leaves it by the nearer side. So does who stands right beside him, for he may lean over; only the one he slaps hands with has to be there. */
function leaveSight(walker, way, { eye, scorer }) {
  const length = Math.hypot(scorer.x - eye.x, scorer.z - eye.z), alongX = (scorer.x - eye.x) / length, alongZ = (scorer.z - eye.z) / length;
  const x = walker.x - eye.x, z = walker.z - eye.z, along = x * alongX + z * alongZ, across = x * alongZ - z * alongX;
  if (along < -sight.eyeMetres || along > length - (walker.slapsHands ? sight.slapsHandsMetres : sight.beyondMetres)) return;
  const half = sight.halfWidthAtEye + (sight.halfWidthAtScorer - sight.halfWidthAtEye) * Math.max(0, along) / length + GOAL_SHOW.bodies.radius, deep = 1 - Math.abs(across) / (half + sight.halfWidthAtEye);
  if (deep <= 0) return;
  const side = Math.sign(across) || 1, inward = (way.x * alongZ - way.z * alongX) * side, leaves = Math.max(0, sight.leavesAt * Math.min(1, deep * 2) - inward);
  way.x += alongZ * side * leaves;
  way.z -= alongX * side * leaves;
}

function move(walker, { time, seconds }) {
  const to = clearOfGoal(walker, { x: walker.x + walker.vx * seconds, z: walker.z + walker.vz * seconds }), x = to.x - walker.x, z = to.z - walker.z;
  const share = Math.min(1, Math.max(room.givesWaySpeed, Math.hypot(walker.vx, walker.vz)) * seconds / (Math.hypot(x, z) || 1));
  Object.assign(walker, { vx: x * share / seconds, vz: z * share / seconds, x: walker.x + x * share, z: walker.z + z * share });
  turn(walker, { time, seconds });
}

function changePace(walker, wanted, { time, seconds }) {
  const isFaster = Math.hypot(wanted.x, wanted.z) > Math.hypot(walker.vx, walker.vz), most = (isDown(walker, time) ? motion.slidesToRest : isFaster ? motion.speedsUp : walker.brakes ?? motion.slowsDown) * seconds;
  const x = wanted.x - walker.vx, z = wanted.z - walker.vz, share = Math.min(1, most / (Math.hypot(x, z) || 1));
  walker.vx += x * share;
  walker.vz += z * share;
}

// He looks the way he runs, and at what he cares for once he stands, or always.
function turn(walker, { time, seconds }) {
  if (isDown(walker, time)) return;
  const { faces, looksAlways } = walker, runs = !looksAlways && Math.hypot(walker.vx, walker.vz) > motion.facesItsWayAbove;
  if (!runs && !faces) return;
  const wanted = runs ? Math.atan2(walker.vx, walker.vz) : Math.atan2(faces.x - walker.x, faces.z - walker.z);
  const off = Math.atan2(Math.sin(wanted - walker.heading), Math.cos(wanted - walker.heading)), most = (runs || looksAlways ? motion.turnsPerSecond : motion.turnsStandingPerSecond) * seconds;
  walker.heading += Math.max(-most, Math.min(most, off));
}

/* The nearer two are, the slower they come closer still: whoever is not on the grass and not the scorer gives way, without running any
   faster for that than he does or could from where he stands. */
function runIntoNobody(walkers, time) {
  const fastest = walkers.map(({ vx, vz }) => Math.max(room.givesWaySpeed, Math.hypot(vx, vz)));
  for (const pair of pairsOf(walkers)) slowDownBetween(pair, time);
  walkers.forEach((walker, index) => {
    const share = Math.min(1, fastest[index] / (Math.hypot(walker.vx, walker.vz) || 1));
    walker.vx *= share;
    walker.vz *= share;
  });
}

const pairsOf = walkers => walkers.flatMap((first, index) => walkers.slice(index + 1).map(second => [first, second]));

function slowDownBetween(pair, time) {
  const [left, right] = pair, x = right.x - left.x, z = right.z - left.z, distance = Math.hypot(x, z);
  if (distance >= room.seenMetres || distance === 0) return;
  const closing = ((left.vx - right.vx) * x + (left.vz - right.vz) * z) / distance, tooFast = closing - Math.max(0, distance - room.closestMetres) / room.brakesInSeconds;
  const giving = pair.filter(walker => givesWay(walker, time));
  if (tooFast <= 0) return;
  for (const walker of giving) {
    const towards = walker === left ? -1 : 1;
    walker.vx += towards * x / distance * tooFast / giving.length;
    walker.vz += towards * z / distance * tooFast / giving.length;
  }
}

const givesWay = (walker, time) => !walker.isScorer && !isDown(walker, time);

// Two who are in each other's way all the same part, no faster than they could step aside.
function keepApart(walkers, { time, seconds }) {
  for (const pair of pairsOf(walkers)) {
    const [left, right] = pair, x = right.x - left.x, z = right.z - left.z, distance = Math.hypot(x, z), moving = pair.filter(walker => givesWay(walker, time));
    if (distance >= room.closestMetres || distance === 0) continue;
    const step = Math.min(room.partsPerSecond * seconds, room.closestMetres - distance) / distance;
    for (const walker of moving) {
      const away = walker === left ? -1 : 1;
      walker.x += away * x * step / moving.length;
      walker.z += away * z * step / moving.length;
    }
  }
}
