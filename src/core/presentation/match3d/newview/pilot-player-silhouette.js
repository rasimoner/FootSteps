import * as THREE from 'three';

const crossSection = {
  arm: { up: new THREE.Vector3(0, 1, 0), front: new THREE.Vector3(0, 0, 1) },
  leg: { up: new THREE.Vector3(1, 0, 0), front: new THREE.Vector3(0, 0, 1) },
};

// Sections follow a continuous surface through the joints rather than overlapping caps.
export function pilotArmSections({ side, joints, build }, parts) {
  const upper = [
    [-.27, .047, .054, 'shirt', -.014],
    [0, .052, .059, 'shirt', -.008],
    [.18, .063, .060, 'shirt', -.006],
    [.32, .060, .055, 'shirt', -.004],
    [.43, .055, .051, 'shirt', -.003],
    [.45, .054, .05, 'trim', -.003],
    [.49, .054, .050, 'trim', -.002],
    [.51, .048, .043, 'skin', -.002],
    [.66, .045, .040, 'skin', 0],
    [.86, .039, .036, 'skin', 0],
    [1, .037, .035, 'skin', 0],
  ];
  const lower = [
    [.13, .040, .036, 'skin', 0],
    [.28, .042, .037, 'skin', -.003],
    [.50, .038, .033, 'skin', -.004],
    [.76, .030, .027, 'skin', -.003],
    [1, .024, .025, 'skin', 0],
  ];
  const setup = { side, positions: joints, build, parts, limb: 'arm' };
  return [...makeSection(upper, setup, ['Arm', 'ForeArm']), ...makeSection(lower, setup, ['ForeArm', 'Hand'])];
}

export function pilotHandSections({ side, joints }, parts) {
  const context = handContext(side, joints, parts);
  const profiles = [
    [0, .023, .025, 0], [.025, .019, .035, .006], [.058, .017, .037, .006], [.087, .012, .034, .008],
  ];
  return profiles.map(([length, height, width, pad]) => handRing(context, { length, height, width, pad }));
}

export function pilotFingerSections({ side, joints }, parts) {
  const context = handContext(side, joints, parts);
  const digits = [
    { base: -.026, tip: -.032, reach: .108, width: .007 },
    { base: -.009, tip: -.010, reach: .126, width: .008 },
    { base: .009, tip: .014, reach: .135, width: .008 },
    { base: .024, tip: .033, reach: .123, width: .008 },
  ];
  return [...digits.map(digit => fingerRings(context, digit)), thumbRings(context)];
}

function handContext(side, joints, parts) {
  return { hand: joints[side + 'Hand'], weight: [[side + 'Hand', 1]], part: parts.skin, sign: side === 'Left' ? 1 : -1 };
}

function fingerRings(context, { base, tip, reach, width }) {
  return [
    handRing(context, { length: .067, width, height: .009, pad: .007, spread: base }),
    handRing(context, { length: (.067 + reach) * .52, width: width * .92, height: .008, pad: .010, spread: (base + tip) / 2 }),
    handRing(context, { length: reach, width: width * .68, height: .006, pad: .014, spread: tip }),
  ].map(ring => ({ ...ring, segments: 8 }));
}

function thumbRings(context) {
  const profiles = [
    [.026, .010, .013, .009, .030], [.041, .010, .011, .011, .043], [.066, .007, .008, .013, .048],
  ];
  return profiles.map(([length, height, width, pad, spread]) => ({
    ...handRing(context, { length, height, width, pad, spread }), segments: 8,
  }));
}

function handRing(context, { length, height, width, pad, spread = 0 }) {
  const { hand, sign, weight, part } = context;
  const center = hand.clone().add(new THREE.Vector3(sign * length, -pad, spread + Math.min(.008, length * .35)));
  return { c: center, u: crossSection.arm.up, v: crossSection.arm.front, ru: height, rv: width, w: weight, part };
}

export function pilotLegSections({ side, joints, build }, parts) {
  const upper = [
    [-.08, .102, .103, 'shorts', .006], [.10, .105, .108, 'shorts', .006],
    [.23, .099, .102, 'shorts', -.002], [.36, .092, .096, 'shorts', .002],
    [.49, .089, .090, 'shorts', .006], [.52, .087, .089, 'trim', .006],
    [.55, .075, .076, 'skin', .008], [.67, .071, .072, 'skin', .011],
    [.81, .061, .064, 'skin', .014], [.92, .053, .059, 'skin', .012],
    [1, .052, .060, 'skin', .012],
  ];
  const lower = [
    [.08, .051, .057, 'skin', .004], [.17, .053, .060, 'skin', -.004],
    [.21, .055, .062, 'sockTrim', -.009], [.24, .056, .062, 'sockTrim', -.011],
    [.26, .056, .062, 'socks', -.012], [.37, .055, .061, 'socks', -.014],
    [.49, .050, .054, 'socks', -.012], [.66, .043, .046, 'socks', -.007],
    [.82, .037, .041, 'socks', -.004], [1.04, .035, .039, 'socks', 0],
  ];
  const setup = { side, positions: joints, build, parts, limb: 'leg' };
  return [...makeSection(upper, setup, ['UpLeg', 'Leg']), ...makeSection(lower, setup, ['Leg', 'Foot'])];
}

function makeSection(rows, setup, names) {
  const from = setup.side + names[0], to = setup.side + names[1];
  const axis = crossSection[setup.limb];
  return rows.map(([t, width, depth, part, offset]) => {
    const center = setup.positions[from].clone().lerp(setup.positions[to], t);
    const shift = setup.limb === 'arm' ? axis.up : axis.front;
    center.addScaledVector(shift, offset);
    return { c: center, u: axis.up, v: axis.front, ru: width * setup.build, rv: depth * setup.build,
      part: setup.parts[part], w: limbWeights({ t, from, to }, setup, names) };
  });
}

function limbWeights({ t, from, to }, { limb, side }, [fromName]) {
  if (fromName === 'Arm' || fromName === 'UpLeg') {
    const upper = Math.max(0, 1 - t / .35);
    const next = jointBlend(t, .72, 1) * .5;
    const connector = limb === 'arm' ? side + 'Shoulder' : 'Hips';
    return [[from, 1 - next - upper * .47], [to, next], [connector, upper * .47]];
  }
  const prior = limb === 'arm' ? side + 'Arm' : side + 'UpLeg';
  const previous = (1 - jointBlend(t, 0, .29)) * .5;
  const next = jointBlend(t, .76, 1) * .74;
  return [[from, 1 - previous - next], [prior, previous], [to, next]];
}

function jointBlend(value, start, end) {
  const progress = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return progress * progress * (3 - 2 * progress);
}
