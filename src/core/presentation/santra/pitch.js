import * as T from 'three';
import { R } from '../../random.js';
import SANTRA_DATA from '../../../data/santra.json';

function mapped(image) {
  const map = new T.Texture(image);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

function paint(width, height, painter) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  painter(canvas.getContext('2d'), width, height);
  return mapped(canvas);
}

function plane(scene, size, material) {
  const mesh = new T.Mesh(new T.PlaneGeometry(...size), new T.MeshBasicMaterial({ side: T.DoubleSide, ...material }));
  scene.add(mesh);
  return mesh;
}

function crowd(c, w, h) {
  const random = R(SANTRA_DATA.seed);
  const palette = ['#861324', '#97152e', '#df1b36', '#faad26', '#c43131', '#101738', '#e3ebf5'];
  c.fillStyle = '#101525'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 20) {
    for (let x = 0; x < w; x += 12) {
      const left = x + random() * 5, top = y + random() * 6;
      c.fillStyle = palette[Math.floor(random() * palette.length)];
      c.fillRect(left, top, 10, 19);
      c.fillStyle = '#bf8c67'; c.fillRect(left + 2, top - 5, 6, 7);
      c.fillStyle = '#17141c'; c.fillRect(left + 2, top - 6, 6, 3);
    }
  }
}

function advertising(c, w, h) {
  const labels = ['RAMS', 'SANTRA 26', 'GALATASARAY', '1905'];
  c.font = '84px Narrow'; c.textAlign = 'center';
  labels.forEach((text, i) => {
    c.fillStyle = ['#11243c', '#0752a5', '#c21431', '#e6aa20'][i];
    c.fillRect(i * w / 4, 0, w / 4, h);
    c.fillStyle = '#fff'; c.fillText(text, (i + .5) * w / 4, .76 * h, w / 5);
  });
}

function stands(scene, full) {
  const tiers = paint(1536, 420, crowd), boards = paint(2048, 128, advertising);
  for (const map of [tiers, boards]) {
    map.wrapS = T.RepeatWrapping;
    map.repeat.x = map === tiers ? 2 : 4;
  }
  for (const angle of (full ? [0, -Math.PI / 2, Math.PI / 2] : [0, -Math.PI / 2])) {
    const end = angle !== 0;
    const fence = plane(scene, [128, 1.08], { map: boards });
    fence.rotation.y = angle;
    fence.position.set(end ? -Math.sign(angle) * 57 : 0, .54, end ? 0 : -37);
    const seats = plane(scene, [128, 27], { map: tiers });
    seats.rotation.order = 'YXZ';
    seats.rotation.set(-.74, angle, 0);
    seats.position.set(end ? -Math.sign(angle) * 69 : 0, 10, end ? 0 : -49);
  }
}

function netting(c) {
  c.strokeStyle = '#ffffffbd'; c.lineWidth = 2;
  for (let i = 0; i <= 512; i += 16) {
    c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.moveTo(0, i); c.lineTo(512, i); c.stroke();
  }
}

function goal(scene) {
  const mat = new T.MeshPhongMaterial({ color: 0xffffff });
  const net = { map: paint(512, 512, netting), transparent: true, depthWrite: false };
  const bar = new T.Mesh(new T.CylinderGeometry(.065, .065, 7.32, 12), mat);
  bar.position.set(52.5, 2.44, 0); bar.rotation.x = Math.PI / 2;
  scene.add(bar);
  for (const side of [-1, 1]) {
    const post = new T.Mesh(new T.CylinderGeometry(.065, .065, 2.44, 12), mat);
    post.position.set(52.5, 1.22, side * 3.66);
    scene.add(post);
    plane(scene, [1.8, 2.44], net).position.set(53.4, 1.22, side * 3.66);
  }
  const back = plane(scene, [7.32, 2.44], net);
  back.rotation.y = -Math.PI / 2; back.position.set(54.3, 1.22, 0);
  const roof = plane(scene, [1.8, 7.32], net);
  roof.rotation.x = -Math.PI / 2; roof.position.set(53.4, 2.44, 0);
}

function ballTexture(c, w, h) {
  const phi = (1 + Math.sqrt(5)) / 2, vertices = [];
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    for (const v of [[0, i, phi * j], [i, phi * j, 0], [phi * j, 0, i]]) vertices.push(new T.Vector3(...v).normalize());
  }
  const pixels = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = 2 * Math.PI * x / w, v = Math.PI * y / h;
    const d = new T.Vector3(-Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v));
    const [a, b] = vertices.map(point => d.dot(point)).sort((l, r) => r - l);
    pixels.data.set(a > .94 || a - b < .012 ? [13, 22, 44, 255] : [250, 252, 255, 255], (y * w + x) * 4);
  }
  c.putImageData(pixels, 0, 0);
}

function completeField(scene, grass) {
  const opposite = grass.clone();
  opposite.position.x *= -1;
  opposite.scale.x = -1;
  scene.add(opposite);
  const other = new T.Group();
  goal(other); other.rotation.y = Math.PI; scene.add(other);
}

export function buildPitch(scene, full = false) {
  const turf = mapped(document.getElementById('turf'));
  turf.anisotropy = 8;
  if (full) {
    turf.offset.x = 19 / 80;
    turf.repeat.x = 61 / 80;
  }
  const grass = plane(scene, [full ? 61 : 80, 80], { map: turf });
  grass.rotation.x = -Math.PI / 2; grass.position.x = full ? 30.5 : 21;
  if (full) completeField(scene, grass);
  const ground = plane(scene, [230, 200], { color: '#245432' });
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.023;
  stands(scene, full); goal(scene);
  const ball = new T.Mesh(new T.SphereGeometry(.135, 24, 16), new T.MeshPhongMaterial({ map: paint(256, 128, ballTexture) }));
  scene.add(ball);
  return ball;
}

export function buildShadows(scene) {
  const map = paint(128, 128, c => {
    const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#03100adf'); gradient.addColorStop(1, '#03100a00');
    c.fillStyle = gradient; c.fillRect(0, 0, 128, 128);
  });
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: .76 });
  const stamps = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2), mat, 80);
  const item = new T.Object3D();
  stamps.frustumCulled = false;
  scene.add(stamps);
  function stamp(point, scale, offset) {
    item.position.set(point.x + offset, .009, point.z - offset);
    item.scale.set(...scale); item.rotation.y = -.78;
    item.updateMatrix(); stamps.setMatrixAt(stamps.count++, item.matrix);
  }
  return frame => {
    stamps.count = 0;
    for (const p of frame.players) {
      stamp(p.position, [1.27, 1, .79], 0);
      stamp(p.position, [.78, 1, 2.36], .46);
    }
    stamp(frame.ball.position, [.5, 1, .5], 0);
    stamps.instanceMatrix.needsUpdate = true;
  };
}
