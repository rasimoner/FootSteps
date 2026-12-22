import * as THREE from 'three';
import { distantFaceGeometry } from './portrait-distance-geometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPortraitSkinMaterial } from './portrait-skin-light.js';
import { stitchAnatomicalNeck } from './anatomical-neck-join.js';
import { alignCervicalSurface, articulatedNeckSkin } from './articulated-neck-pilot.js';
import { anatomicalHand } from './anatomical-hand.js';
import { isOldHand, sculptAthleticLimb } from './anatomical-limbs.js';

const headBone = 2;
const neckBase = 1.49;
const neckTop = 1.648;
const skullBase = 1.545;
const skullForward = .037;
export const previousProportions = { width: 1.10, height: 1.035, depth: 1, lift: 0, neckWidthTaper: .38, neckDepthTaper: .30 };
export const athleticProportions = { width: 1.23, height: 1.135, depth: 1.08, lift: .006, neckWidthTaper: .18, neckDepthTaper: .16 };

function isNeck(part) { return part.bone === headBone && part.rows[0][0] <= neckBase + .001; }

export function preserveSantraBody(original, { rig, style, tone, proportions = previousProportions, anatomy = false, shoulderProfile, retainHands = false }) {
  const geometry = original.clone();
  const parts = rig.styles[style].map(id => rig.parts[id]);
  const skin = parts.find(isNeck).color;
  const recolor = new THREE.Color(tone), prior = new THREE.Color(skin);
  recolor.setRGB(recolor.r / prior.r, recolor.g / prior.g, recolor.b / prior.b);
  const indices = [], ranges = [];
  let start = 0;
  for (const part of parts) {
    const end = start + part.rows.length * (part.segments + 1);
    if (keepBodyPart(part, { anatomy, skin, shoulderProfile, retainHands })) {
      ranges.push([start, end]);
      if (part.color === skin) adjustSkin(geometry, { part, start, end, recolor, proportions });
      if (anatomy) sculptAthleticLimb(geometry.attributes.position, { part, start, skin });
    }
    start = end;
  }
  const source = original.index.array;
  for (let i = 0; i < source.length; i += 3) {
    if (ranges.some(([left, right]) => source[i] >= left && source[i] < right)) indices.push(source[i], source[i + 1], source[i + 2]);
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function keepBodyPart(part, { anatomy, skin, shoulderProfile, retainHands }) {
  const body = part.bone !== headBone || (!anatomy && isNeck(part));
  const shoulderShell = Array.isArray(part.bone) && part.bone[0] === 1 && [6,11].includes(part.bone[1]);
  return body && !(anatomy && !retainHands && isOldHand(part, skin)) && !(shoulderProfile === "single-shell" && shoulderShell);
}

function adjustSkin(geometry, { part, start, end, recolor, proportions }) {
  const color = geometry.attributes.color, point = geometry.attributes.position;
  for (let i = start; i < end; i++) {
    color.setXYZ(i, color.getX(i) * recolor.r, color.getY(i) * recolor.g, color.getZ(i) * recolor.b);
    if (isNeck(part)) point.setXYZ(i, ...fitNeckPoint([point.getX(i), point.getY(i), point.getZ(i)], proportions));
  }
}

export function fitNeckPoint([x, y, z], proportions) {
  const blend = THREE.MathUtils.smoothstep(y, 1.54, neckTop);
  return [x * (1 - proportions.neckWidthTaper * blend), y + proportions.lift * blend,
    z * (1 - proportions.neckDepthTaper * blend) + .018 * blend];
}

// Keep the lower neck and its opening unchanged, tapering into the narrower skull.
const skullWidthTransition = { bottom: 1.62, top: 1.64 };
export function fitSkullPoint([x, y, z], proportions) {
  const skullBlend = THREE.MathUtils.smoothstep(y, skullWidthTransition.bottom, skullWidthTransition.top);
  const width = THREE.MathUtils.lerp(1, proportions.skullWidthFactor ?? 1, skullBlend);
  return [x * proportions.width * width, skullBase + (y - skullBase) * proportions.height + proportions.lift,
    z * proportions.depth + skullForward];
}

function fitFaceGeometry(geometry, proportions) {
  const point = geometry.attributes.position;
  for (let i = 0; i < point.count; i++) point.setXYZ(i, ...fitSkullPoint([point.getX(i), point.getY(i), point.getZ(i)], proportions));
  geometry.computeVertexNormals();
  return geometry;
}

function skinAttributes(geometry, neckWeights = [], articulated = false) {
  const count = geometry.attributes.position.count;
  const uv = [], skin = [], weights = [];
  for (let i = 0; i < count; i++) {
    uv.push(.009, .015);
    const head = neckWeights[i] ?? 1;
    const binding = articulated && neckWeights.length
      ? articulatedNeckSkin({height: geometry.attributes.position.getY(i), forward: geometry.attributes.position.getZ(i), legacyHeadWeight: head})
      : {indices: [headBone,1,0,0], weights: [head,1-head,0,0]};
    skin.push(...binding.indices);
    weights.push(...binding.weights);
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skin, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return geometry;
}

export function faceGeometry(asset, { proportions, anatomy, neckProfile, articulated, forward }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(asset.p, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(asset.c.map(value => Math.min(1, value * 1.10)), 3));
  geometry.setIndex(asset.i);
  fitFaceGeometry(geometry, proportions);
  const weights = anatomy ? stitchAnatomicalNeck(geometry, asset.tone, neckProfile) : [];
  skinAttributes(geometry, weights, articulated);
  alignCervicalSurface(geometry, forward);
  return geometry;
}

function eyeGeometry(eye, { radius, color, thickness, shift, distant }, proportions) {
  const geometry = new THREE.SphereGeometry(radius, distant ? 8 : 16, distant ? 6 : 10);
  geometry.scale(1, 1, thickness);
  geometry.translate(eye.p[0], eye.p[1], eye.p[2] + shift);
  const pigment = new THREE.Color(color), colors = [];
  for (let i = 0; i < geometry.attributes.position.count; i++) colors.push(...pigment.toArray());
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return skinAttributes(fitFaceGeometry(geometry, proportions));
}

function eyeSections(eye, { iris, distant }, proportions) {
  const r = eye.r;
  return [
    eyeGeometry(eye, { radius: r, color: '#ddd1bf', thickness: .99, shift: 0, distant }, proportions),
    eyeGeometry(eye, { radius: r * .46, color: iris, thickness: .32, shift: r * .9, distant }, proportions),
    eyeGeometry(eye, { radius: r * .23, color: '#160e0c', thickness: .22, shift: r * 1.027, distant }, proportions),
  ];
}

export function alignedEyes(asset, proportions, forward) {
  const eyes = asset.eyes.flatMap(eye => eyeSections(eye, { iris:asset.iris, distant: Boolean(asset.distant) }, proportions));
  for (const eye of eyes) alignCervicalSurface(eye, forward);
  return eyes;
}

function portraitBodyGeometry(body, asset, { rig, style, proportions, anatomy, neckProfile }) {
  return preserveSantraBody(body.geometry, { rig, style, tone: asset.tone, proportions, anatomy, shoulderProfile: neckProfile?.shoulderProfile });
}

export function fitSantraFace(body, asset, { rig, style, proportions = previousProportions, anatomy = false, neckProfile, articulated = false, forward = 0, rosterDetail = false }) {
  const base = portraitBodyGeometry(body, asset, { rig, style, proportions, anatomy, neckProfile });
  const face = faceGeometry(asset, { proportions, anatomy, neckProfile, articulated, forward });
  const eyes = alignedEyes(asset, proportions, forward);
  const hands = anatomy ? [anatomicalHand({ side: -1, tone: asset.tone, bone: 7 }), anatomicalHand({ side: 1, tone: asset.tone, bone: 12 })] : [];
  assemblePortrait(body, { base, face, eyes, hands }, {
    rig, style, tone: asset.tone, proportions, anatomy, neckProfile, rosterDetail, asset, forward,
  });
  face.dispose(); eyes.forEach(mesh => mesh.dispose());
  body.material.userData.outlineParameters = { visible: false };
}

function assemblePortrait(body, { base, face, eyes, hands }, input) {
  const { neckProfile, rosterDetail } = input;
  if (neckProfile?.sealCollar) {
    const portrait = mergeGeometries([face, ...eyes]);
    const surface = attachSkinnedSurface(body, portrait, portraitSurfaceMaterial(body, neckProfile));
    if (rosterDetail) installRosterDetail(body, { base, hands, surface, face }, { ...input, shoulderProfile: neckProfile.shoulderProfile });
    else body.geometry = base;
  } else {
    const joined = mergeGeometries([base, face, ...eyes]);
    if (!joined) throw new Error('The portrait mesh must use the existing footballer skin attributes.');
    body.geometry = joined;
    base.dispose();
  }
  if (!rosterDetail) for (const geometry of hands) attachSkinnedSurface(body, geometry);
}

function portraitSurfaceMaterial(body, profile) {
  return profile.balancedSkinLighting ? createPortraitSkinMaterial(body.material) : body.material;
}

export function attachSkinnedSurface(body, geometry, material = body.material) {
  if (!geometry) throw new Error('A skinned surface requires matching vertex attributes.');
  const surface = new THREE.SkinnedMesh(geometry, material);
  surface.bind(body.skeleton, body.bindMatrix);
  surface.frustumCulled = false; surface.castShadow = true;
  body.add(surface);
  return surface;
}

// Keep five-finger hands in close shots, but use the existing lighter hand silhouette
// at broadcast distances. Skin tone, body contour and head remain identical.
function installRosterDetail(body, { base, hands, surface, face }, input) {
  const distant = preserveSantraBody(body.geometry, { ...input, retainHands: true });
  const detail = mergeGeometries([base, ...hands]);
  if (!detail) throw new Error('Unable to assemble the detailed player body.');
  body.geometry = distant;
  const farFace = distantFaceGeometry(face);
  const farEyes = alignedEyes({ ...input.asset, distant:true }, input.proportions, input.forward);
  const farPortrait = mergeGeometries([farFace, ...farEyes]);
  [farFace,...farEyes].forEach(geometry => geometry.dispose());
  const nearPortrait = surface.geometry;
  body.userData.ownedPortraitGeometries = [distant, detail, nearPortrait, farPortrait];
  body.userData.portraitDetail = { distant, detail, surface, nearPortrait, farPortrait };
  surface.geometry = farPortrait;
  [base,...hands].forEach(geometry => geometry.dispose());
}
