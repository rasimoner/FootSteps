const SIDES = ['Left', 'Right'], OUTWARD = { Left: 1, Right: -1 }, DEGREES = 180 / Math.PI, BENT_RADIANS = 0.14;

/* The joints of a drawn leg in degrees, read from where its bones are and not from how somebody meant to put them. The
   rig stands upright with its boots flat and straight ahead when every angle is nothing. Read from the hips down:
     hip     forward, outward (less than nothing crosses over) and turned out about the thigh
     knee    bent
     ankle   up (the toes towards the shin), out (the boot turned out against the knee) and tilted onto its edge */
function readLegJoints(actor, { THREE }) {
  const placeOf = name => new THREE.Vector3().setFromMatrixPosition(actor.bones[name].matrixWorld), turnOf = name => actor.bones[name].getWorldQuaternion(new THREE.Quaternion());
  const pelvis = turnOf('Hips').invert();
  return SIDES.map(side => {
    const [hip, knee, ankle] = ['UpLeg', 'Leg', 'Foot'].map(part => placeOf(side + part)), out = OUTWARD[side];
    const thigh = knee.clone().sub(hip).normalize(), shin = ankle.clone().sub(knee).normalize(), hinge = hingeOf({ THREE, thigh, shin, upper: turnOf(`${side}UpLeg`) });
    const seen = thigh.clone().applyQuaternion(pelvis), neutral = new THREE.Vector3(1, 0, 0).addScaledVector(seen, -seen.x).normalize();
    const drawnHinge = hinge.clone().applyQuaternion(pelvis), turned = Math.atan2(neutral.clone().cross(drawnHinge).dot(seen), neutral.dot(drawnHinge));
    const up = shin.clone().negate(), across = hinge.clone().addScaledVector(up, -hinge.dot(up)).normalize(), ahead = across.clone().cross(up);
    const boot = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, ahead)).invert().multiply(turnOf(`${side}Foot`)), { x, y, z } = new THREE.Euler().setFromQuaternion(boot, 'YXZ');
    return { side, hip: { forward: DEGREES * Math.atan2(seen.z, -seen.y), outward: DEGREES * Math.asin(seen.x * out), turnedOut: -DEGREES * turned * out }, knee: { bent: DEGREES * thigh.angleTo(shin) },
      ankle: { up: -DEGREES * x, turnedOut: DEGREES * y * out, tilted: DEGREES * z * out } };
  });
}

// The axis the knee bends about, from his right to his left. A leg that is nearly straight does not show it, its thigh does.
function hingeOf({ THREE, thigh, shin, upper }) {
  const drawn = new THREE.Vector3(1, 0, 0).applyQuaternion(upper);
  if (thigh.angleTo(shin) < BENT_RADIANS) return drawn.addScaledVector(thigh, -drawn.dot(thigh)).normalize();
  const hinge = thigh.clone().cross(shin).normalize();
  return hinge.dot(drawn) < 0 ? hinge.negate() : hinge;
}

module.exports = { readLegJoints };
