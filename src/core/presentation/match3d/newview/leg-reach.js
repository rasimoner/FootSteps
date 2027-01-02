// The two-bone reach of a leg: hip, knee and ankle turned so that the boot gets where it is needed, as far as they go.
import * as THREE from 'three';
import LEG_JOINTS from '../../../../data/match-sim-leg-joints.json' with { type: 'json' };
import { backUnderHip, bendAnkle, hangingTurn, isHuman, keepBesideHip, keepOffHip, keepUnderHip, kneeAxis, lowestEdge, outwardOf } from './leg-joints.js';
import { boneOffset, sizeOf } from './rig.js';
import { placeOf, refreshBone } from './body-matrices.js';

const SETTLED = THREE.MathUtils.degToRad(LEG_JOINTS.settledDegrees), FOLDED = Math.cos(THREE.MathUtils.degToRad(LEG_JOINTS.knee.bent)), SLACK = 0.005, STRAIGHT = 1e-5, FORWARDS = 0.05;
const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0), place = new THREE.Vector3(), size = new THREE.Vector3(), spare = new THREE.Vector3();
const hip = new THREE.Vector3(), way = new THREE.Vector3(), line = new THREE.Vector3(), pole = new THREE.Vector3(), thigh = new THREE.Vector3(), shin = new THREE.Vector3(), offset = new THREE.Vector3();
const world = new THREE.Quaternion(), parent = new THREE.Quaternion(), pelvis = new THREE.Quaternion(), turned = new THREE.Quaternion(), unscaled = new THREE.Matrix4();

/* Puts the toe joint at `toe` with the boot turned as `boot` says, both in the world. The knee bends to where `poleWant`
   points, forwards without one, and goes round with the boot; the more it `stays`, from 0 to 1, the less. No joint goes
   further than a man's does: where the ankle has to give way the boot turns about its toe without digging in, and a toe the
   hip does not get to stays short of its place. Only this leg's own bones are moved and brought up to date. */
export function reachWithLeg(actor, side, { toe, boot, poleWant, stays = 0 }) {
  const { upper, lower, foot, bones } = legOf(actor, side);
  placeOf(upper, hip);
  turnOf(actor.bones.Hips, pelvis);
  if (poleWant) pole.copy(poleWant); else pole.set(Math.sin(actor.heading), 0, Math.cos(actor.heading));
  const hinge = bendTowards(actor, side, { toe, boot, stays }), back = backUnderHip(thigh, { side, pelvis }, world);
  if (back) {
    for (const part of [thigh, shin, hinge]) part.applyQuaternion(back);
    foldShin(bones, hinge);
    bendAnkle({ side, shin: { way: shin, hinge }, wanted: boot }, turned);
  }
  // Each bone hangs on the one before; what hangs on the boot follows once all three are turned.
  hang(upper, { child: lower, way: thigh, hinge });
  hang(lower, { child: foot, way: shin, hinge });
  turnTo(foot, turned);
  foot.updateMatrixWorld(true);
}

/* The bones of a leg, how long its two parts are and where its toe joint is from its ankle. That stays the same as long as he
   is as large as he is, and is asked for several times a picture. */
export function legOf(actor, side) {
  const size = sizeOf(actor), legs = actor.legs?.size === size ? actor.legs : actor.legs = { size, Left: measureLeg(actor, 'Left'), Right: measureLeg(actor, 'Right') };
  return legs[side];
}

function measureLeg(actor, side) {
  const [upper, lower, foot, toe] = ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map(part => actor.bones[side + part]), size = sizeOf(actor);
  return { upper, lower, foot, toe, bones: { upper: lower.position.length() * size, lower: foot.position.length() * size }, sole: boneOffset(actor, `${side}ToeBase`) };
}

// The knee of a leg whose thigh was turned back under its hip folds until the ankle is as high again as it was wanted.
function foldShin({ upper, lower }, hinge) {
  const high = (way.y - upper * thigh.y) / lower, aside = spare.copy(hinge).cross(shin).y, most = Math.hypot(shin.y, aside);
  if (high <= shin.y || most < Math.abs(high)) return;
  const fold = Math.atan2(aside, shin.y) - Math.sign(aside) * Math.acos(high / most), left = Math.max(0, Math.acos(FOLDED) - thigh.angleTo(shin));
  shin.applyAxisAngle(hinge, THREE.MathUtils.clamp(fold, -left, left));
}

/* Where the ankle has to be depends on how the boot is turned, and how far that turns on where the leg goes: it is worked out
   again until neither moves. Leaves the ways of `thigh` and `shin` and the boot as it is `turned`, and says what the knee
   bends about. */
function bendTowards(actor, side, { toe, boot, stays }) {
  const size = sizeOf(actor), { sole, bones } = legOf(actor, side), edge = lowestEdge(side, boot);
  let bend = { leans: 0, settled: false }, raised = 0;
  turned.copy(boot);
  for (let count = 0; count < LEG_JOINTS.tries && !bend.settled; count++) {
    way.copy(toe).sub(offset.copy(sole).applyQuaternion(turned)).sub(hip);
    way.y += raised;
    bend = bendOnce({ side, boot, bones, stays }, bend);
    // How much deeper the boot gets with its toe where it was, turned like that and not as wanted.
    raised = Math.max(0, edge - lowestEdge(side, turned)) * size;
  }
  return bend.hinge;
}

// `leans` is how far the thigh goes further out than the way to the ankle.
function bendOnce({ side, boot, bones, stays }, { leans }) {
  keepOffHip(way, { pelvis, nearest: foldedLength(bones) });
  const { y: high } = way, kept = keepOffGrass(keepBesideHip(keepUnderHip(way, { pelvis, bones, ahead: bendLeg(bones, way.length()).angle }), { side, pelvis, leans }), high), bent = bendLeg(bones, kept.length());
  line.copy(way).normalize();
  const hinge = kneeAxis({ side, pelvis, line }, { pole, boot, stays });
  layBones(bent, hinge);
  const gives = bendAnkle({ side, shin: { way: shin, hinge }, wanted: boot }, turned), leant = outwardOf(thigh, side, pelvis) - outwardOf(line, side, pelvis);
  return { hinge, leans: leant, settled: !gives && Math.abs(leant - leans) < SETTLED };
}

// A leg the hip has turned downwards bends until the ankle is as high again as it was wanted.
const keepOffGrass = (way, high) => way.y < high && high < 0 ? way.multiplyScalar(high / way.y) : way;

/* Which way the knee points in the pose he is in now. A leg that is nearly straight does not tell; that one bends
   forwards. */
export function kneeWay(actor, side) {
  const { upper, lower, foot } = legOf(actor, side), top = placeOf(upper, new THREE.Vector3());
  const line = placeOf(foot, new THREE.Vector3()).sub(top).normalize(), out = placeOf(lower, new THREE.Vector3()).sub(top);
  return ratherForwards(actor, out.addScaledVector(line, -out.dot(line))).normalize();
}

// The nearer a knee is to the line of its leg, the more it points to where he looks.
export const ratherForwards = ({ heading }, way) => way.add(place.set(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(FORWARDS));

/* Whatever has posed that leg, a recorded move or a mix of two poses: its boot stays where it is, and the leg gets there the
   way a man's does. A pose a man can take is left as it is. */
export function keepLegHuman(actor, side) {
  const { upper, lower, foot } = legOf(actor, side), knee = placeOf(lower, line);
  turnOf(lower, parent).multiply(world.setFromUnitVectors(place.copy(foot.position).normalize(), down).invert());
  const leg = { side, pelvis: turnOf(actor.bones.Hips, pelvis), thigh: thigh.copy(knee).sub(placeOf(upper, hip)).normalize(), shin: placeOf(foot, shin).sub(knee).normalize(), hinge: pole.set(1, 0, 0).applyQuaternion(parent), boot: turnOf(foot, turned) };
  if (!isHuman(leg)) moveToe(actor, side, placeOf(actor.bones[`${side}ToeBase`], new THREE.Vector3()));
}

// Puts the toe joint somewhere else, with the boot and the knee turned the way the pose has them.
export function moveToe(actor, side, toe) {
  reachWithLeg(actor, side, { toe, boot: turnOf(actor.bones[`${side}Foot`], new THREE.Quaternion()), poleWant: kneeWay(actor, side), stays: 1 });
}

/* A leg whose ankle is `distance` away from the hip: how far along that line the knee is and how far off it, and the angle
   between the line and the thigh. */
function bendLeg({ upper, lower }, distance) {
  const reached = THREE.MathUtils.clamp(distance, foldedLength({ upper, lower }), upper + lower - SLACK), along = (upper * upper - lower * lower + reached * reached) / (2 * reached), off = Math.sqrt(Math.max(STRAIGHT, upper * upper - along * along));
  return { reached, along, off, angle: Math.atan2(off, along) };
}

// How near the ankle gets to the hip.
const foldedLength = ({ upper, lower }) => Math.sqrt(upper * upper + lower * lower + 2 * upper * lower * FOLDED);

// Which way its two bones go then, the knee bending about `hinge`.
function layBones({ reached, along, off }, hinge) {
  thigh.copy(line).cross(hinge).multiplyScalar(off).addScaledVector(line, along);
  shin.copy(line).multiplyScalar(reached).sub(thigh).normalize();
  thigh.normalize();
}

// Turns a bone so that its child lies along `way` and its joint bends about `hinge`.
function hang(bone, { child, way, hinge }) {
  turnTo(bone, hangingTurn({ way, hinge }, world).multiply(parent.setFromUnitVectors(place.copy(child.position).normalize(), down)));
  refreshBone(bone);
}

const turnTo = (bone, turn) => bone.quaternion.copy(turnOf(bone.parent, parent).invert().multiply(turn));

// How a bone is turned in the world, as its matrices were last brought up to date. A man is as much larger in every direction.
export function turnOf({ matrixWorld }, out) {
  const { elements } = matrixWorld, x = elements[0], y = elements[1], z = elements[2];
  return out.setFromRotationMatrix(unscaled.copy(matrixWorld).scale(size.setScalar(1 / Math.sqrt(x * x + y * y + z * z))));
}

export const headingTurn = (yaw, out) => out.setFromAxisAngle(up, yaw);
