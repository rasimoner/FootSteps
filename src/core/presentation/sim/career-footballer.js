import { paintColors } from '../../paint-colors.generated.js';
import { CanvasTexture, SRGBColorSpace, Quaternion, Vector3 } from 'three';
import { footballerBody, kitSlots } from '../santra/footballer-body.js';
import { transferFootballerPose } from '../santra/footballer-pose.js';
import rig from '../santra/rig.json';

function careerShirt({ kit, no, name }, canvas) {
  canvas.width = 512;
  canvas.height = 320;
  const paint = canvas.getContext('2d');
  paint.fillStyle = kit.shirt;
  paint.fillRect(0, 0, 512, 320);
  paint.fillStyle = kit.stripe;
  if (kit.stripes) {
    for (let x = 16; x < 512; x += 64) paint.fillRect(x, 0, 32, 320);
    paint.fillStyle = kit.shirt;
    paint.fillRect(304, 54, 160, 190);
  } else paint.fillRect(0, 0, 256, 20);
  paintLettering(paint, { kit, no, name });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function paintLettering(paint, { kit, no, name }) {
  paint.textAlign = 'center';
  paint.fillStyle = kit.number;
  paint.shadowColor = kit.numberEdge;
  paint.shadowBlur = 6;
  paint.font = 'bold 150px sans-serif';
  paint.fillText(no, 384, 228, 125);
  paint.font = 'bold 28px sans-serif';
  paint.fillText(name, 384, 90, 130);
  paint.shadowBlur = 0;
  paint.fillStyle = paintColors.paletteNeutral_100_39;
  paint.fillRect(0, 309, 512, 11);
  kitSlots.forEach((key, index) => {
    paint.fillStyle = kit[key];
    paint.fillRect(512 * (index + 1) / (kitSlots.length + 1) - 32, 309, 64, 11);
  });
}

export function dressCareerPlayer(player, canvas) {
  if (player.keeper) return;
  // The final style is goalkeeper-only. The initial phase is seeded by the career identity.
  const style = Math.floor(player.phase * (rig.styles.length - 1));
  const body = footballerBody(style, careerShirt(player, canvas ?? document.createElement('canvas')), true);
  for (const mesh of [...player.model.children]) {
    if (!mesh.isSkinnedMesh) continue;
    player.model.remove(mesh);
    mesh.material.map?.dispose();
    mesh.material.dispose();
  }
  body.castShadow = true;
  body.layers.enable(1);
  player.model.add(body);
  player.body = body;
  player.syncBody = syncCareerPose;
}

const offset = new Vector3(), inverse = new Quaternion();

export function syncCareerPose(player) {
  const bones = player.body.skeleton.bones, source = player.bones;
  transferFootballerPose(bones, source);
  // Match the planted leg chain in hip space despite the shorter Santra pelvis.
  inverse.copy(source.Hips.quaternion).invert();
  offset.subVectors(source.Hips.position, bones[0].position).applyQuaternion(inverse);
  alignLeg(bones, source, 'Left');
  alignLeg(bones, source, 'Right');
}

function alignLeg(bones, source, side) {
  const thigh = side === 'Left' ? 8 : 3;
  bones[thigh].position.copy(source[side+'UpLeg'].position).add(offset);
  bones[thigh+1].position.copy(source[side+'Leg'].position);
  bones[thigh+2].position.copy(source[side+'Foot'].position);
}
