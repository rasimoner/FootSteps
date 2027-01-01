// What a man's hip, knee and ankle can do. Every leg of the view is posed through here, so that none of them goes further.
import * as THREE from 'three';
import LEG_JOINTS from '../../../../data/match-sim-leg-joints.json' with { type: 'json' };

const { degToRad, clamp, lerp, smoothstep } = THREE.MathUtils, inRadians = range => range.map(degToRad);
const HIP = { outward: inRadians(LEG_JOINTS.hip.outward), forward: inRadians(LEG_JOINTS.hip.forward), turnedOut: inRadians(LEG_JOINTS.hip.turnedOut) };
const ANKLE = { up: inRadians(LEG_JOINTS.ankle.up), turnedOut: inRadians(LEG_JOINTS.ankle.turnedOut), tilted: inRadians(LEG_JOINTS.ankle.tilted) };
const KNEE_FOLLOWS = inRadians(LEG_JOINTS.knee.follows), SETTLED = degToRad(LEG_JOINTS.settledDegrees), OUTWARD = { Left: 1, Right: -1 }, FLAT = 1e-6, STEEP = 1.2, LYING = 0.5, ASIDE = 0.5, LOOSE = degToRad(LEG_JOINTS.looseDegrees), FOLDED = degToRad(LEG_JOINTS.knee.bent), TELLS = [0.15, 0.6];
const across = new THREE.Vector3(1, 0, 0), forwards = new THREE.Vector3(0, 0, 1), seen = new THREE.Vector3(), other = new THREE.Vector3(), axis = new THREE.Vector3();
const SOLE_EDGES = Object.fromEntries(Object.entries(OUTWARD).map(([side, out]) => [side, LEG_JOINTS.soleEdges.map(([x, y, z]) => new THREE.Vector3(x * out, y, z))]));
const turn = new THREE.Quaternion(), frame = new THREE.Quaternion(), basis = new THREE.Matrix4(), angles = new THREE.Euler();

const within = (value, [least, most]) => clamp(value, least, most);

// Asked for dozens of times a picture; Math.hypot takes several times as long.
const lengthOf = (one, other) => Math.sqrt(one * one + other * other);

/* The way from the hip to the ankle, kept where the thigh can go: not far over to the other side, nor far out. The ankle comes
   in over the grass then, no lower than it was. `pelvis` is how his hips are turned in the world, `share` how much of its way
   the hip is to use, and the thigh of a bent leg goes `leans` further out than the way to the ankle. */
export function keepBesideHip(way, { side, pelvis, share = 1, leans = 0 }) {
  const [inward, out] = HIP.outward, outward = outwardOf(way, side, pelvis), kept = clamp(outward, share * inward - leans, share * out - leans);
  return kept === outward ? way : slide(way, across, { pelvis, by: Math.tan(kept) * lengthOf(seen.y, seen.z) * OUTWARD[side] - seen.x });
}

// How far out a way goes from the hip, as an angle; less than nothing when it goes over to the other side.
export function outwardOf(way, side, pelvis) {
  seen.copy(way).applyQuaternion(turn.copy(pelvis).invert());
  return Math.atan2(seen.x * OUTWARD[side], lengthOf(seen.y, seen.z));
}

/* The same for how far the thigh swings back and up in front, which on a bent leg goes `ahead` of the way to the ankle.
   `bones` are how long its two parts are. */
export function keepUnderHip(way, { pelvis, bones, ahead }) {
  seen.copy(way).applyQuaternion(turn.copy(pelvis).invert());
  const forward = Math.atan2(seen.z, -seen.y), over = forward + ahead - within(forward + ahead, HIP.forward);
  if (over === 0) return way;
  return over > 0 || forward < -STEEP ? swingTo(way, { pelvis, swung: forward - over }) : slide(way, forwards, { pelvis, by: farthestBack(seen, bones) - seen.z });
}

// How far behind the hip an ankle gets that stays as far below it, with the thigh as far back as it goes.
function farthestBack({ x, y, z }, { upper, lower }) {
  const [back] = HIP.forward, upright = Math.cos(Math.atan2(x, lengthOf(y, z))), drop = -y - upright * upper * Math.cos(back);
  return upright * upper * Math.sin(back) - Math.sqrt(Math.max(0, (upright * lower) ** 2 - drop ** 2));
}

/* What is left of the way back for a thigh that came out further than its hip goes: a turn about that hip, for the whole
   leg. Nothing when it is about where it may be. */
export function backUnderHip(thigh, { side, pelvis }, out) {
  const outward = outwardOf(thigh, side, pelvis), aside = within(outward, HIP.outward) - outward, forward = Math.atan2(seen.z, -seen.y), ahead = within(forward, HIP.forward) - forward;
  if (Math.max(Math.abs(aside), Math.abs(ahead)) < LOOSE) return null;
  out.setFromAxisAngle(axis.copy(thigh).cross(other.copy(across).applyQuaternion(pelvis)).normalize(), aside * OUTWARD[side]);
  return out.premultiply(turn.setFromAxisAngle(other.copy(across).applyQuaternion(pelvis), -ahead));
}

// A leg that is raised, or lies back, goes round its hip instead.
function swingTo(way, { pelvis, swung }) {
  const length = lengthOf(seen.y, seen.z);
  return way.set(seen.x, -Math.cos(swung) * length, Math.sin(swung) * length).applyQuaternion(pelvis);
}

/* A knee folds only so far: an ankle wanted `nearest` to the hip or nearer stays that far off it, straight below or ahead of
   where it was wanted and no further to the side. */
export function keepOffHip(way, { pelvis, nearest }) {
  if (way.length() >= nearest) return way;
  const { x, y, z } = seen.copy(way).applyQuaternion(turn.copy(pelvis).invert()), aside = clamp(x, -nearest * ASIDE, nearest * ASIDE), out = Math.sqrt(nearest ** 2 - aside ** 2) / Math.max(FLAT, lengthOf(y, z));
  return way.set(aside, y * out, z * out).applyQuaternion(pelvis);
}

// Along the grass, however the pelvis is tilted, by as much as `by` is along that axis of it.
function slide(way, axisOfPelvis, { pelvis, by }) {
  other.copy(axisOfPelvis).applyQuaternion(pelvis);
  const level = axis.copy(other).setY(0).normalize(), share = level.dot(other);
  return share > LYING ? way.addScaledVector(level, by / share) : way.addScaledVector(other, by);
}

/* How near a hip is to the end of its way in or out with the ankle `way` off it: at 1 the leg goes no further to that side. */
export function hipStrain(way, side, pelvis) {
  const outward = outwardOf(way, side, pelvis), [inward, out] = HIP.outward;
  return outward < 0 ? outward / inward : outward / out;
}

/* The axis the knee bends about, from his right to his left. The knee looks where it was wanted as long as the boot looks
   about the same way, goes round with a boot that does not, and stops where the hip does; as far as it
   `stays` in the pose, from 0 to 1, it goes round only for what the ankle cannot. `line` is the way from the hip to the ankle. */
export function kneeAxis({ side, pelvis, line }, { pole, boot, stays }) {
  const hinge = pole.clone().cross(line).normalize(), out = OUTWARD[side], [inward, outward] = KNEE_FOLLOWS, [ankleIn, ankleOut] = ANKLE.turnedOut;
  const toe = flattened(other.copy(across).applyQuaternion(boot), line), apart = toe ? out * angleAbout(line, hinge, toe) : 0;
  turnAbout(hinge, line, out * (clamp(apart, lerp(inward, ankleIn, stays), lerp(outward, ankleOut, stays)) - apart));
  const straight = flattened(other.copy(across).applyQuaternion(pelvis), line), turned = straight ? out * angleAbout(line, straight, hinge) : 0;
  return turnAbout(hinge, line, out * (turned - within(turned, HIP.turnedOut)));
}

// The part of `vector` that is square to `line`; nothing when there is hardly any.
function flattened(vector, line) {
  vector.addScaledVector(line, -vector.dot(line));
  return vector.lengthSq() < FLAT ? null : vector.normalize();
}

// How far `from` has to be turned to the left, seen from above a leg that hangs down along `line`, to get to `to`.
const angleAbout = (line, from, to) => Math.atan2(-axis.copy(from).cross(to).dot(line), from.dot(to));

const turnAbout = (vector, line, angle) => angle === 0 ? vector : vector.applyAxisAngle(line, angle);

// How a bone is turned that hangs along `way` and whose joint bends about `hinge`.
export function hangingTurn({ way, hinge }, out) {
  const left = axis.copy(hinge).addScaledVector(way, -hinge.dot(way)).normalize(), top = seen.copy(way).negate();
  return out.setFromRotationMatrix(basis.makeBasis(left, top, other.crossVectors(left, top)));
}

/* Turns `boot`, as it is wanted, back to where the ankle lets it go on that `shin`. Says whether it had to be turned. */
export function bendAnkle({ side, shin, wanted }, boot) {
  const out = OUTWARD[side];
  hangingTurn(shin, frame);
  const { x, y, z } = ankleAngles(turn.copy(frame).invert().multiply(wanted));
  angles.set(-within(-x, ANKLE.up), out * within(out * y, ANKLE.turnedOut), out * within(out * z, ANKLE.tilted), 'YXZ');
  boot.copy(frame).multiply(turn.setFromEuler(angles));
  return Math.max(Math.abs(angles.x - x), Math.abs(angles.y - y), Math.abs(angles.z - z)) > SETTLED;
}

/* A boot that is wanted square to the shin or beyond, as when the shin lies flat behind him, hardly tells which way it is
   turned and tilted: it is bent that far and looks straight ahead. */
function ankleAngles(boot) {
  const { x, y, z } = angles.setFromQuaternion(boot, 'YXZ'), told = smoothstep(Math.cos(x), ...TELLS), back = Math.abs(y) > Math.PI / 2;
  return back ? { x: Math.sign(x) * Math.PI - x, y: told * (y - Math.sign(y) * Math.PI), z: told * (z - Math.sign(z) * Math.PI) } : { x, y: told * y, z: told * z };
}

/* Whether a leg that is posed already bends no further than a man's: `thigh` and `shin` are the ways its bones hang, `hinge`
   the axis of its knee and `boot` the way it is turned, all in the world. */
export function isHuman({ side, pelvis, thigh, shin, hinge, boot }) {
  const out = OUTWARD[side], isIn = (value, [least, most]) => value >= least - SETTLED && value <= most + SETTLED;
  if (thigh.angleTo(shin) > FOLDED + SETTLED || !isIn(outwardOf(thigh, side, pelvis), HIP.outward) || !isIn(Math.atan2(seen.z, -seen.y), HIP.forward)) return false;
  const straight = flattened(other.copy(across).applyQuaternion(pelvis), thigh);
  if (straight && !isIn(-out * angleAbout(thigh, straight, hinge), HIP.turnedOut)) return false;
  const { x, y, z } = ankleAngles(turn.copy(hangingTurn({ way: shin, hinge }, frame)).invert().multiply(boot));
  return isIn(-x, ANKLE.up) && isIn(out * y, ANKLE.turnedOut) && isIn(out * z, ANKLE.tilted);
}

// How far the lowest edge of its sole is below the toe of a boot, as a height off it.
export function lowestEdge(side, boot) {
  let lowest = Infinity;
  for (const edge of SOLE_EDGES[side]) lowest = Math.min(lowest, heightOf(edge, boot));
  return lowest;
}

// How high a point is once it is turned like that; nobody asks where else it goes.
export function heightOf({ x, y, z }, { x: turnX, y: turnY, z: turnZ, w }) {
  const acrossX = 2 * (turnY * z - turnZ * y), acrossY = 2 * (turnZ * x - turnX * z), acrossZ = 2 * (turnX * y - turnY * x);
  return y + w * acrossY + turnZ * acrossX - turnX * acrossZ;
}
