// Puts the detailed footballer on an animated actor: kit and limbs, head with eyes and painted hair, loose hair cards.
import { BackSide, Color, Matrix4, Mesh, MeshBasicMaterial, SkinnedMesh } from 'three';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { bodySkeleton, loadFootballerBody } from './body-model.js';
import { figureOf, ownBody, shapeBody } from './body-shape.js';
import { headPictures, loadFootballerHeads } from './head-model.js';
import { createHairMaterial, hairCards } from './hair-cards.js';
import { createKitMaterial } from './kit-material.js';
import { letteringTexture, loadLetteringFont } from './lettering.js';
import { createSkinMaterial } from './skin-material.js';

export { onHeadPictures } from './head-model.js';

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

function growHair(identity, { bones, inverses }, headBone) {
  if (!identity.hair) return undefined;
  const mesh = new Mesh(hairCards(identity), createHairMaterial(identity.hair));
  mesh.applyMatrix4(inverses[bones.indexOf('Head')]);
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

// He is made as tall and as broad as he is, and his shoulders with him; without a stature he is the model himself.
function giveStature(actor, body, stature) {
  if (!stature) return body;
  const figure = figureOf(stature), own = ownBody(body), { LeftArm, RightArm, Head } = actor.bones;
  shapeBody(own, body, figure);
  actor.model.scale.setScalar(figure.scale);
  Head.scale.setScalar(figure.head);
  LeftArm.position.x += Math.sign(LeftArm.position.x) * figure.shoulders;
  RightArm.position.x += Math.sign(RightArm.position.x) * figure.shoulders;
  return own;
}

export function dressFootballer(actor, { body: shared, headOf }, { face, stature }) {
  const body = giveStature(actor, shared, stature), identity = headOf(face), tone = new Color().fromArray(identity.tone), skeleton = bodySkeleton(body, actor.bones);
  const lettering = letteringTexture(actor, document.createElement('canvas'));
  removeStandIn(actor);
  const kit = skinned(body.far, createKitMaterial({ kit: { ...actor.kit, boot: bootColor(actor) }, skin: tone, lettering }, body.surfaceMap), skeleton);
  const head = skinned(identity.far, createSkinMaterial(headPictures(face), identity.tone), skeleton);
  const hair = growHair(identity, body, actor.bones.Head), lining = sewLining(body.far, actor.kit, skeleton);
  actor.model.add(kit);
  kit.add(head, lining);
  actor.body = kit;
  // Levels of detail, from far to near, are switched by the projected height (sim/roster-model-detail.js).
  const levels = ['far', 'middle', 'near'].map(name => ({ body: body[name], head: identity[name] }));
  kit.userData.portraitDetail = { levels, level: 0, heights: MODEL.detailHeights, surface: head, lining, hair };
  if (body !== shared) kit.userData.ownedPortraitGeometries = [body.near, body.middle, body.far];
  kit.material.addEventListener('dispose', () => [lettering, head.material, lining.material, hair?.material].forEach(resource => resource?.dispose()));
}
