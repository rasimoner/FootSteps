import { attachFictionalHead, loadFictionalHead } from './fictional-head-pilot.js';
import { anatomicalNeckFit, previousNeckFit } from './fictional-neck-pilot.js';
import { addSantraPilotFabric, replacePilotKitMaterial } from './fictional-kit-pilot.js';

import { fitSantraFace, athleticProportions, previousProportions } from './santra-face-fit.js';
import rig from '../santra/rig.json';
import { forwardSkullAlignment, installArticulatedNeck } from './articulated-neck-pilot.js';
import { neckProfiles } from './neck-profile-pilot.js';

const subject = 6;

export async function loadStadiumPlayerPilot(model = 'candidate') {
  const face = await loadFictionalHead();
  return {
    describe(player) {
      if (!isSubject(player) || ['volume', 'proportion', 'anatomy', 'neck-rig', 'neck-aligned', ...Object.keys(neckProfiles)].includes(model)) return player;
      return { ...player, closeupSkin: face.tone, closeupKit: true, silhouettePilot: true, refinedNeck: true };
    },
    dress(actor, fallback) {
      if (!isSubject(actor)) { fallback(actor); return; }
      if (['volume', 'proportion', 'anatomy', 'neck-rig', 'neck-aligned', ...Object.keys(neckProfiles)].includes(model)) {
        fallback(actor);
        const style = Math.floor(actor.phase * (rig.styles.length - 1));
        const proportions = model === 'volume' ? previousProportions : portraitProportions(model);
        const articulated = ['neck-rig', 'neck-aligned', 'neck-soft', 'neck-nape', 'neck-axis-b', 'neck-face-light', 'neck-shoulder-shell', 'neck-shoulder-ratio', 'neck-shoulder-volume', 'neck-volume-eight', 'neck-volume-twelve', 'neck-volume-three'].includes(model);
        const forward = ['neck-aligned', 'neck-soft', 'neck-nape', 'neck-axis-b', 'neck-face-light', 'neck-shoulder-shell', 'neck-shoulder-ratio', 'neck-shoulder-volume', 'neck-volume-eight', 'neck-volume-twelve', 'neck-volume-three'].includes(model) ? forwardSkullAlignment : 0;
        const neckProfile = neckProfiles[neckProfiles[model] ? model : articulated ? 'neck-d' : model];
        if (articulated) installArticulatedNeck(actor, forward);
        fitSantraFace(actor.body, face, { rig, style, proportions, anatomy: model === 'anatomy' || Boolean(neckProfile), neckProfile, articulated, forward });
        addSantraPilotFabric(actor.body.material);
        return;
      }
      attachFictionalHead(actor, face, model === 'before' ? previousNeckFit : anatomicalNeckFit);
      replacePilotKitMaterial(actor, { homeYoke: true });
      actor.body.material.userData.outlineParameters = { visible: false };
    },
  };
}

function portraitProportions(model) {
  const profile = neckProfiles[model];
  if (!profile?.headWidthFactor) return athleticProportions;
  return { ...athleticProportions, width: athleticProportions.width * profile.headWidthFactor,
    height: athleticProportions.height * (profile.headHeightFactor ?? 1), depth: athleticProportions.depth * (profile.headDepthFactor ?? 1) };
}

function isSubject(player) {
  return player.id === subject && player.side === 'user' && !player.keeper;
}
