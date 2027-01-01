import { Vector3 } from 'three';
import { dressFootballer, faceArrives, loadFootballerModel } from '../../src/core/presentation/footballer/footballer-model.js';
import { rosterLooks } from '../../src/core/presentation/sim/roster-identity.js';
import { drawScenePicture } from '../../src/core/presentation/sim/scene-stage.js';
import { lookOf } from '../../src/core/players/face-look.js';
import { drawAt, install, showAsInTheGame, stage } from './keeper-fixture.mjs';

// The page of the keepers, with the bodies, the faces and the picture of a career match. Test-only, bundled by the smoke runner.
const FEET = ['LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase'], MOSTLY = .5, point = new Vector3();

async function installDressed(recording) {
  const model = await loadFootballerModel(), faces = [];
  const dress = actor => {
    // His face and his build go by his name, and a recording has none.
    const looks = rosterLooks(Object.assign(actor, { name: `Oyuncu ${actor.no}` }));
    dressFootballer(actor, model, looks);
    faces.push(faceArrives(lookOf(looks.face)));
  };
  showAsInTheGame({ dress, draw: () => drawScenePicture(stage) });
  install(recording);
  await Promise.all(faces);
}

// How high over the grass the lowest point of his boots is drawn; in the grass it is below zero.
function lowestBoot(id) {
  const { body } = stage.runtime.players.find(player => player.id === id), { position } = body.geometry.attributes;
  body.skeleton.update();
  return Math.min(...bootPoints(body).map(index => body.applyBoneTransform(index, point.fromBufferAttribute(position, index)).applyMatrix4(body.matrixWorld).y));
}

// His boots are the points of his skin that move with the bones of his feet.
function bootPoints({ skeleton, geometry: { attributes: { skinIndex, skinWeight } } }) {
  const feet = new Set(FEET.map(name => skeleton.bones.findIndex(bone => bone.name === name)));
  const share = index => [0, 1, 2, 3].reduce((sum, slot) => sum + (feet.has(skinIndex.getComponent(index, slot)) ? skinWeight.getComponent(index, slot) : 0), 0);
  return Array.from({ length: skinIndex.count }, (_none, index) => index).filter(index => share(index) > MOSTLY);
}

globalThis.scorpionEvidence = { install: installDressed, drawAt: (time, keeperId) => ({ ...drawAt(time), lowestBoot: lowestBoot(keeperId) }) };
