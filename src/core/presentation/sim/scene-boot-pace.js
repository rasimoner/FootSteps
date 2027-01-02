import * as THREE from 'three';
import FOOTING from '../../../data/match-sim-footing.json';

const { pace: settings } = FOOTING, { clamp, lerp } = THREE.MathUtils;

/* Nobody sees how hard a leg is swung, only how far its way bends from one picture to the next. In a match that is played faster,
   or drawn in fewer pictures, a leg goes round as softly as ever on the screen: this is the share it then has of what it can, and
   no less than the `softest`. A kick has its moment, and is as hard as it is. */
const seenShare = (seconds, softest = settings.softestSwing) => clamp((settings.smoothPicture / seconds) ** 2, softest, 1);

// One who `readies` a pass, from 0 to 1, has his boots back under him by the time the button is let go.
export const swingShare = (seconds, readies = 0) => lerp(seenShare(seconds), settings.readyShare, readies);

/* How fast each boot or knee of the last picture went, seen from the body that carries it. Whoever put it there, it goes on from
   that. */
export function paceOfJoints({ vel }, { before, now }, seconds) {
  const paceOf = side => before && seconds > 0 ? now[side].clone().sub(before[side]).divideScalar(seconds).sub(vel) : new THREE.Vector3();
  return { Left: paceOf('Left'), Right: paceOf('Right') };
}

// How much faster each goes than in the picture before.
export const pushOfJoints = (before, now) => before && { Left: now.Left.clone().sub(before.Left), Right: now.Right.clone().sub(before.Right) };

/* The next place of a boot on its way to a spot that moves itself. As long as a leg can follow it, the boot is where the spot
   is. Where the spot leaps, or sets off at once, the leg gathers speed as fast as a man's does, goes after it, and has slowed
   down again when it is there: nothing is left over that it would trail behind by. */
export function swingTowards({ toe, pace, aim }, { velocity, seconds, fastest, share = seenShare(seconds), hardest = share * settings.hardestSwing, ways = ALONG_AND_UP }) {
  const way = aim.place.clone().sub(toe).divideScalar(seconds).sub(velocity);
  if (!pace || way.distanceTo(pace) <= hardest * seconds && way.length() <= fastest) return way.clampLength(0, fastest);
  return ways.map(part => steered({ way: part(way), pace: part(pace), leads: part(aim.pace) }, { hardest, share, seconds })).reduce((sum, step) => sum.add(step)).clampLength(0, fastest);
}

export const flat = way => way.clone().setY(0);
export const upright = ({ y }) => new THREE.Vector3(0, y, 0);
const ALONG_AND_UP = [flat, upright];

// Up and down a boot goes by itself: however far it still has to go along the grass, it does not stay up for that. It comes down
// harder than it is swung, and is caught as hard.
function steered({ way, pace, leads }, { hardest, share, seconds }) {
  const gap = way.sub(leads), left = gap.length() * seconds, comesDown = gap.x === 0 && gap.z === 0 && gap.y < 0, hardestCatch = share * settings.hardestCatch, brakes = comesDown ? hardestCatch : settings.brakingShare * hardest;
  const closes = Math.min(left / seconds, Math.sqrt(2 * brakes * left)), push = gap.setLength(closes).add(leads).sub(pace);
  return push.clampLength(0, comesDown ? (push.y < 0 ? share * settings.hardestDrop : hardestCatch) * seconds : hardest * seconds).add(pace);
}

// The same for a boot that a kick, a poke or a trick has him put down somewhere: it goes there as hard as he steps, and the grass stops it.
export function swingToStand({ toe, pace }, { place, velocity, seconds, fastest }) {
  const still = velocity.clone().negate(), isThere = toe.distanceTo(place) < settings.standsFrom;
  return isThere ? still.addScaledVector(place.clone().sub(toe), 1 / seconds) : swingTowards({ toe, pace, aim: { place, pace: still } }, { velocity, seconds, fastest, hardest: settings.hardestPlacing });
}

// A boot that has to be there in time is not slowed down as much.
const hardestReach = seconds => seenShare(seconds, settings.softestReach) * settings.hardestReach;

// How long a boot takes to go that far to a ball, from standstill to standstill.
export const secondsToSwing = (metres, seconds) => 2 * Math.sqrt(metres / hardestReach(seconds));

/* The same for a boot that has to be somewhere in `left` seconds, at the ball: it sets off at once, as hard as it has to be there
   in time and no harder than a leg can, and gets there no faster than it can stop. One that is going the other way and is late for it is
   turned round as hard as he steps. */
export function swingToMeet({ toe, pace, push: before }, { place, left, velocity, seconds, fastest, hardest: most = hardestReach(seconds) }) {
  const gap = place.clone().sub(toe).addScaledVector(velocity, -seconds), time = left + seconds;
  if (!pace) return gap.divideScalar(seconds).clampLength(0, fastest);
  const hardest = gap.dot(pace) < 0 && pushFor(gap, pace, time).length() > most ? Math.max(most, settings.hardestPlacing) : most;
  const distance = gap.length(), closes = Math.min(fastest, distance / seconds, Math.sqrt(settings.meetingSpeed ** 2 + 2 * settings.brakingShare * hardest * distance));
  const wanted = time > settings.timedPictures * seconds ? timely(gap, { pace, time, seconds, hardest }) : gap.clone().divideScalar(time);
  if (wanted.length() > closes) wanted.setLength(closes);
  return changedTo(wanted.sub(pace).clampLength(0, hardest * seconds), { before, seconds, hardest }).add(pace);
}

// A leg does not go from its hardest push ahead to its hardest one back in a single picture, whatever has thrown it about `before`.
function changedTo(push, { before, seconds, hardest }) {
  if (!before) return push;
  const last = before.clone().clampLength(0, hardest * seconds);
  return push.sub(last).clampLength(0, seenShare(seconds, settings.softestReach) * settings.hardestChange * seconds).add(last);
}

// How hard it has to be pushed all the way to cover that gap just in time.
const pushFor = (gap, pace, time) => gap.clone().addScaledVector(pace, -time).multiplyScalar(2 / time ** 2);

// How fast it has to go in the next picture to cover that gap just in time, arriving softly if there is time for it.
function timely(gap, { pace, time, seconds, hardest }) {
  const arrives = gap.clone().multiplyScalar(2 / time).sub(pace).clampLength(0, settings.meetingSpeed);
  const push = gap.clone().multiplyScalar(6 / time ** 2).addScaledVector(pace, -4 / time).addScaledVector(arrives, -2 / time);
  if (push.length() > hardest) push.copy(pushFor(gap, pace, time));
  return push.multiplyScalar(seconds).add(pace);
}

/* Where a boot or a knee is bound for in this picture, and how fast that spot goes, seen from the body. A spot that leaps has
   not gone there: it goes on as fast as before, unless it is still as fast in the next picture. */
export function aimAt(last, place, { velocity, seconds }) {
  if (!last) return { place, pace: velocity.clone().negate(), seen: velocity.clone().negate() };
  const seen = place.clone().sub(last.place).divideScalar(seconds).sub(velocity), leaps = seen.distanceTo(last.seen) > settings.leapShare * settings.hardestSwing * seconds;
  return { place, pace: leaps ? last.pace : seen, seen };
}
