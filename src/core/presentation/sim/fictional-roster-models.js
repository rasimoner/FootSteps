import { athleticProportions, fitSantraFace } from './santra-face-fit.js';
import { neckProfiles } from './neck-profile-pilot.js';
import { forwardSkullAlignment, installArticulatedNeck } from './articulated-neck-pilot.js';
import { addSantraPilotFabric } from './fictional-kit-pilot.js';
import { loadFictionalHead } from './fictional-head-pilot.js';
import { dressFictionalKeeper } from './fictional-keeper-model.js';

const variantCount = 23;
const approvedProfile = neckProfiles['neck-shoulder-volume'];
export const approvedPortraitFit = {
  neckProfile: approvedProfile, anatomy: true, articulated: true, forward: forwardSkullAlignment,
  proportions: { ...athleticProportions, width: athleticProportions.width * approvedProfile.headWidthFactor,
    height: athleticProportions.height * approvedProfile.headHeightFactor, depth: athleticProportions.depth * approvedProfile.headDepthFactor },
};

// Preserve individual faces while preventing the widest baked variants from
// magnifying the approved portrait width a second time.
const upperSkullHeight = 1.64;
const maximumRelativeSkullWidth = 1.03;
function skullHalfWidth(asset) {
  let width = 0;
  for (let i = 0; i < asset.p.length; i += 3) {
    if (asset.p[i + 1] >= upperSkullHeight) width = Math.max(width, Math.abs(asset.p[i]));
  }
  return width;
}

export function rosterFaceFit(asset, reference) {
  const limit = skullHalfWidth(reference) * maximumRelativeSkullWidth;
  const width = skullHalfWidth(asset);
  if (width <= limit) return approvedPortraitFit;
  return { ...approvedPortraitFit, proportions: { ...approvedPortraitFit.proportions, skullWidthFactor: limit / width } };
}

export function rosterFaceIndex(player) {
  if (player.id === 6 && player.side === 'user' && /^Burak\b/i.test(player.name)) return 0;
  // Opponent slot IDs can change after a substitution. Their club/name remains stable in live and archived matches.
  let hash = 2166136261;
  const identity = player.appearanceClub ? player.appearanceClub + ':' + player.name : String(player.name) + ':' + player.id;
  for (const letter of identity) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return 1 + (hash >>> 0) % variantCount;
}

function unpack(value, Type, scale = 1) {
  const bytes = Uint8Array.from(atob(value), character => character.charCodeAt(0));
  return Array.from(new Type(bytes.buffer), number => number / scale);
}

export function decodeRosterFaces({ indices, faces }) {
  const topology = unpack(indices, Uint16Array);
  return faces.map(({ p, c, ...appearance }) => ({ ...appearance,
    p: unpack(p, Int16Array, 10000), c: unpack(c, Uint8Array, 255), i: topology }));
}

let loaded;
export function loadFictionalRoster() {
  loaded ??= Promise.all([loadFictionalHead(), fetch(new URL('../../../assets/models/fictional-roster-bank.json', import.meta.url)).then(response => {
    if (!response.ok) throw new Error('Fictional face bank could not be loaded.');
    return response.json();
  })]).then(([approved, bank]) => [approved, ...decodeRosterFaces(bank)]);
  return loaded;
}

export function fictionalRosterPresentation(faces, rig) {
  const faceFor = player => faces[rosterFaceIndex(player)];
  const fits = faces.map(face => rosterFaceFit(face, faces[0]));
  return {
    describe(player) {
      const face = faceFor(player);
      return player.keeper ? { ...player, closeupSkin: face.tone, refinedNeck: true } : player;
    },
    dress(actor, fallback) {
      const index = rosterFaceIndex(actor);
      const face = faces[index], fit = fits[index];
      if (actor.keeper) { dressFictionalKeeper(actor, face, fit); return; }
      fallback(actor);
      const style = Math.floor(actor.phase * (rig.styles.length - 1));
      installArticulatedNeck(actor, forwardSkullAlignment);
      fitSantraFace(actor.body, face, { ...fit, rig, style, rosterDetail:true });
      addSantraPilotFabric(actor.body.material);
    },
  };
}
