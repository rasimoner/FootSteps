import { paintColors } from '../../paint-colors.generated.js';
import { CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';

export function plazaPavers() {
  const { canvas, context } = textureCanvas();
  context.fillStyle = paintColors.paletteNeutral_48; context.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) for (let col = -1; col < 8; col++) paver(context, [row, col]);
  return repeatTexture(canvas, 12, 24);
}

function paver(context, [row, col]) {
  const x = col * 32 + 16 * (row % 2), y = row * 32;
  const shade = 99 + (row * 13 + col * 17 + 44) % 23;
  context.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 5})`;
  context.fillRect(x + 1, y + 1, 30, 30);
  context.fillStyle = paintColors.paletteAmber_74_2; context.fillRect(x + 1, y + 1, 30, 1);
  context.fillStyle = paintColors.paletteSky_17_6; context.fillRect(x + 1, y + 30, 30, 1);
}

export function gateGlass() {
  const { canvas, context } = textureCanvas(), gradient = context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, paintColors.paletteSky_57); gradient.addColorStop(.19, paintColors.paletteSky_39);
  gradient.addColorStop(.55, paintColors.paletteSky_21); gradient.addColorStop(1, paintColors.paletteSky_14_3);
  context.fillStyle = gradient; context.fillRect(0, 0, 256, 256);
  context.fillStyle = paintColors.paletteSky_78;
  for (let index = 0; index < 4; index++) {
    context.fillRect(15 + index * 59, 22, 1, 195);
    context.fillRect(29 + index * 59, 79, 9, 3);
  }
  context.fillStyle = paintColors.paletteCoral_75; context.fillRect(0, 39, 256, 2);
  context.fillStyle = paintColors.paletteSky_12_5; context.fillRect(0, 232, 256, 24);
  return repeatTexture(canvas, 1, 1);
}

function textureCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  return { canvas, context: canvas.getContext('2d') };
}

function repeatTexture(canvas, x, y) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(x, y);
  return texture;
}

export function arrivalBanner(at, side) {
  const geometry = new PlaneGeometry(.91, 1.63, 12, 16);
  const material = new MeshStandardMaterial({ color: paintColors.paletteCoral_75_2, roughness: .92, side: DoubleSide });
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.castShadow = true;
  return { mesh, side };
}

export function waveArrivalBanner({ mesh, side }, time) {
  const positions = mesh.geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const u = (positions.getX(index) * side + .455) / .91;
    const y = positions.getY(index);
    positions.setZ(index, u * (.07 * Math.sin(time * 6 - y * 4 + u * 8) + .04));
  }
  positions.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}
