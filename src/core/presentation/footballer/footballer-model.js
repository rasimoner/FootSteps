// Puts the detailed footballer on an animated actor: kit and limbs, head with eyes and painted hair, loose hair cards.
import { BackSide, Color, Matrix4, Mesh, MeshBasicMaterial, SkinnedMesh } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { bodySkeleton, loadFootballerBody } from './body-model.js';
import { giveStature } from './body-shape.js';
import { paintWhenSeen } from './face-painter.js';
import { createHairMaterial } from './hair-cards.js';
import { loadFootballerHeads } from './head-model.js';
import { createKitMaterial } from './kit-material.js';
import { letteringTexture, loadLetteringFont, reprint } from './lettering.js';
import { createSkinMaterial } from './skin-material.js';

export { shapeFootballer } from './body-shape.js';
export { faceArrives, onFaceLayers } from './face-layers.js';
export { facesReady } from './face-painter.js';

const { footballer: MODEL } = SIM_VIEW_DATA;
let loaded;
export function loadFootballerModel() {
  loaded ??= Promise.all([loadFootballerBody(), loadFootballerHeads(), loadLetteringFont()]).then(([body, headOf]) => ({ body, headOf }));
  return loaded;
}

// A shadow never shows more than the distant level, whichever one is drawn (body-model.js).
const distantShadow = {
  onBeforeShadow(...[, , , , geometry]) { geometry.setDrawRange(0, geometry.userData.distantIndices); },
  onAfterShadow(...[, , , , geometry]) {
    const { index, userData: { distantIndices } } = geometry, start = index.count > distantIndices ? distantIndices : 0;
    geometry.setDrawRange(start, index.count - start);
  },
};

function skinned(geometry, material, skeleton) {
  const mesh = new SkinnedMesh(geometry, material);
  mesh.bind(skeleton, new Matrix4());
  Object.assign(mesh, distantShadow, { castShadow: true, receiveShadow: true, frustumCulled: false });
  mesh.layers.enable(1);
  return mesh;
}

// The inside of sleeves and shorts is a plain dark lining. It is drawn after the kits, so only what shows through
// their openings costs anything.
function sewLining(geometry, kit, skeleton) {
  const material = new MeshBasicMaterial({ color: new Color(kit.shirt).multiplyScalar(MODEL.lining), side: BackSide });
  material.userData.outlineParameters = { visible: false };
  const mesh = skinned(geometry, material, skeleton);
  return Object.assign(mesh, { castShadow: false, receiveShadow: false, renderOrder: 1, visible: false });
}

function growHair(identity, { bones, boneInverses }, headBone) {
  if (!identity.hair) return undefined;
  const mesh = new Mesh(identity.hair.cards, createHairMaterial(identity.hair));
  mesh.applyMatrix4(boneInverses[bones.indexOf(headBone)]);
  Object.assign(mesh, { frustumCulled: false, visible: false });
  headBone.add(mesh);
  return mesh;
}

// The career's initial phase is seeded by the player's identity, so his boots stay the same all season.
const bootColor = actor => MODEL.boots[Math.floor((actor.phase ?? 0) * MODEL.boots.length)];

function removeStandIn(actor) {
  for (const mesh of actor.model.children.filter(child => child.isSkinnedMesh)) {
    actor.model.remove(mesh);
    mesh.material.map?.dispose();
    mesh.material.dispose();
  }
}

// Levels of detail, from far to near, are switched by the projected height (sim/roster-model-detail.js).
const LEVELS = ['far', 'middle', 'near'];

function putOnHead(actor, identity) {
  const kit = actor.body, detail = kit.userData.portraitDetail, { level, levels, heights } = detail;
  const head = skinned(identity[LEVELS[level]], createSkinMaterial(identity.colors.skin), kit.skeleton), hair = growHair(identity, kit.skeleton, actor.bones.Head);
  paintWhenSeen(head, identity);
  kit.add(head);
  levels.forEach((shown, at) => { shown.head = identity[LEVELS[at]]; });
  if (hair) hair.visible = level === heights.length;
  Object.assign(detail, { surface: head, hair });
}

function releaseHead({ levels, surface, hair }) {
  for (const resource of [...levels.map(({ head }) => head), surface.material, hair?.geometry, hair?.material]) resource?.dispose();
}

export function dressFootballer(actor, { body: shared, headOf }, { face, stature }) {
  const body = giveStature(actor, shared, stature), identity = headOf(face), skeleton = bodySkeleton(body, actor.bones);
  const lettering = actor.lettering = letteringTexture(actor), tone = new Color().fromArray(identity.colors.skin);
  removeStandIn(actor);
  const kit = skinned(body.far, createKitMaterial({ kit: { ...actor.kit, boot: bootColor(actor) }, skin: tone, lettering }, body.surfaceMap), skeleton);
  const lining = sewLining(body.far, actor.kit, skeleton), detail = { levels: LEVELS.map(name => ({ body: body[name] })), level: 0, heights: MODEL.detailHeights, lining };
  actor.model.add(kit);
  kit.add(lining);
  actor.body = kit;
  Object.assign(kit.userData, { portraitDetail: detail, ownedPortraitGeometries: body === shared ? [] : [body.near, body.middle, body.far] });
  putOnHead(actor, identity);
  kit.material.addEventListener('dispose', () => {
    releaseHead(detail);
    [lettering, lining.material].forEach(resource => resource.dispose());
  });
}

/* Another face on a man who is already dressed. What he wore before is given back by the function this returns, once
   the new one has been drawn: until then its shaders are still of use. */
export function changeFace(actor, { headOf }, face) {
  const { material, userData: { portraitDetail: detail } } = actor.body, before = { ...detail, levels: detail.levels.map(level => ({ ...level })) };
  const identity = headOf(face);
  for (const mesh of [before.surface, before.hair]) mesh?.removeFromParent();
  putOnHead(actor, identity);
  material.userData.tint(new Color().fromArray(identity.colors.skin));
  return () => releaseHead(before);
}

// his name or number has changed since he was dressed
export const printShirt = actor => reprint(actor.lettering, actor);
