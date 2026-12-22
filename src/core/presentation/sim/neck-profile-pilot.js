// Measurements are in the existing player rig's bind space (metres).
const collar = { y: 1.478, width: .082, depth: .071, center: -.010, mix: 1, head: 0 };
function ring(y, dimensions, head) {
  const [width, depth, center] = dimensions;
  return { y, width, depth, center, mix: 1, head };
}

export const previousNeckProfile = {
  opening: { width: .060, depth: .047, center: -.010, y: 1.565, rearLift: .013 },
  rearStart: -.058, rearEnd: -.093, widthStart: .064, widthEnd: .086,
  rings: [ring(1.54,[.061,.052,-.010],.88), ring(1.515,[.067,.057,-.009],.52), collar],
};

export const neckProfiles = {
  'neck-a': {
    opening: { width: .070, depth: .062, center: -.008, y: 1.565, rearLift: .012 },
    rearStart: -.070, rearEnd: -.098, widthStart: .073, widthEnd: .088,
    rings: [ring(1.54,[.071,.064,-.008],.83), ring(1.515,[.075,.067,-.009],.47), collar],
  },
  'neck-b': {
    opening: { width: .076, depth: .074, center: .005, y: 1.565, rearLift: .012 },
    rearStart: -.069, rearEnd: -.097, widthStart: .079, widthEnd: .090,
    rings: [ring(1.54,[.075,.070,.001],.78), ring(1.515,[.078,.070,-.004],.42), collar],
  },
  'neck-d': {
    opening: { width: .077, depth: .064, center: -.004, y: 1.565, rearLift: .012 },
    rearStart: -.071, rearEnd: -.098, widthStart: .079, widthEnd: .090,
    rings: [
      ring(1.550,[.087,.078,-.004],.77),
      ring(1.525,[.096,.088,-.006],.40),
      ring(1.478,[.112,.103,-.010],0),
    ],
    sealCollar: true,
  },
  'neck-soft': {
    opening: { width: .077, depth: .064, center: -.004, y: 1.565, rearLift: .012 },
    rearStart: -.071, rearEnd: -.098, widthStart: .079, widthEnd: .090,
    rings: [
      ring(1.555,[.078,.067,-.005],.88),
      ring(1.545,[.080,.070,-.007],.74),
      ring(1.535,[.083,.074,-.009],.60),
      ring(1.520,[.089,.081,-.010],.35),
      ring(1.500,[.100,.092,-.010],.12),
      ring(1.478,[.112,.103,-.010],0),
    ],
    sealCollar: true,
  },
  'neck-c': {
    opening: { width: .083, depth: .076, center: .006, y: 1.565, rearLift: .010 },
    rearStart: -.070, rearEnd: -.099, widthStart: .084, widthEnd: .094,
    rings: [ring(1.54,[.080,.074,.003],.75), ring(1.515,[.083,.073,-.003],.38), collar],
  },
};

neckProfiles['neck-nape'] = { ...neckProfiles['neck-soft'], upperNapeRelief: .016 };

// Recess only the anterior throat contour; rear surface and collar endpoints stay fixed.
function recessFront(section, amount) {
  return { ...section, depth: section.depth - amount / 2, center: section.center - amount / 2 };
}
function alignedThroat(amount) {
  const source = neckProfiles['neck-nape'];
  return { ...source, opening: recessFront(source.opening, amount), rings: source.rings.map((section, i) => recessFront(section, amount * [1,.9,.75,.45,.15,0][i])) };
}
neckProfiles['neck-axis-b'] = alignedThroat(.018);

neckProfiles['neck-face-light'] = { ...neckProfiles['neck-axis-b'], balancedSkinLighting: true };

neckProfiles['neck-shoulder-shell'] = { ...neckProfiles['neck-face-light'], shoulderProfile: 'single-shell' };

neckProfiles['neck-shoulder-ratio'] = { ...neckProfiles['neck-shoulder-shell'], headWidthFactor: 1.04 };

function expandSection(section, factor) {
  return { ...section, width: section.width * factor, depth: section.depth * factor };
}

function fullerHeadNeck(factor) {
  const base = neckProfiles['neck-shoulder-shell'];
  const rearFactor = 1 + (factor - 1) * .55;
  return {
    ...base, headWidthFactor: factor, headHeightFactor: factor, headDepthFactor: factor,
    opening: expandSection(base.opening, factor),
    rings: base.rings.map((section, index) => expandSection(section, 1 + (factor - 1) * [1,.9,.75,.45,.15,0][index])),
    widthStart: base.widthStart * factor, widthEnd: base.widthEnd * factor,
    rearStart: base.rearStart * rearFactor, rearEnd: base.rearEnd * rearFactor,
  };
}
neckProfiles['neck-shoulder-volume'] = fullerHeadNeck(1.045);
neckProfiles['neck-volume-eight'] = fullerHeadNeck(1.08);
neckProfiles['neck-volume-twelve'] = fullerHeadNeck(1.12);
neckProfiles['neck-volume-three'] = fullerHeadNeck(1.03);
