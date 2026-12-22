const armBones = new Set([6,11]);
const thighBones = new Set([3,8]);
const calfBones = new Set([4,9]);
const handBones = new Set([7,12]);

export function isOldHand(part, skin) {
  return handBones.has(part.bone) && part.color === skin;
}

function bump(y, center, spread) { return Math.exp(-(((y - center) / spread) ** 2)); }

function armContour(y, x, z) {
  const biceps = .007 * bump(y, 1.25, .055) * Math.max(0, z) ** 2;
  const triceps = .004 * bump(y, 1.26, .06) * Math.max(0, -z) ** 2;
  const forearm = .006 * bump(y, 1.065, .065) * Math.abs(x) ** 2;
  return { width: forearm + .003 * bump(y, 1.22, .045), depth: biceps + triceps };
}

function thighContour(y, x, z) {
  const quadriceps = .007 * bump(y, .626, .070) * Math.max(0,z) ** 2 * (.7 + .3 * Math.abs(x));
  const knee = .005 * bump(y, .508, .023) * Math.max(0, z) ** 3;
  return { width: .003 * bump(y, .585, .053), depth: quadriceps + knee };
}

function calfContour(y, x, z) {
  return { width: .005 * bump(y, .33, .071) * Math.abs(x), depth: .009 * bump(y, .337, .07) * Math.max(0,-z) ** 2 };
}

function contourFor(part, skin) {
  if (part.color === skin && armBones.has(part.bone)) return armContour;
  if (part.color === skin && thighBones.has(part.bone)) return thighContour;
  if (calfBones.has(part.bone)) return calfContour;
  return null;
}

export function sculptAthleticLimb(positions, { part, start, skin }) {
  const contour = contourFor(part, skin);
  if (!contour) return;
  const stride = part.segments + 1;
  for (let row = 0; row < part.rows.length; row++) {
    const [y, centerX, centerZ, width, depth] = part.rows[row];
    for (let step = 0; step < stride; step++) {
      const index = start + row * stride + step;
      const x = (positions.getX(index) - centerX) / Math.max(width, .0001);
      const z = (positions.getZ(index) - centerZ) / Math.max(depth, .0001);
      const change = contour(y, x, z);
      positions.setXYZ(index, positions.getX(index) + x * change.width, y, positions.getZ(index) + z * change.depth);
    }
  }
}
