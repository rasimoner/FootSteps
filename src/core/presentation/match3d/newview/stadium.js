import { paintColors } from '../../../paint-colors.generated.js';
import { layBroadcastGrass } from '../../santra/grass.js';
import { createTerraces } from '../../crowd/supporters.js';
// Toon stadium for the new match view: pitch, goals, flags, boards, stands and an animated crowd.
import * as THREE from 'three';
import SIM_VIEW_DATA from '../../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../../data/match-sim.json';
import BALL_DATA from '../../../../data/ball-physics.json';
import { daylight } from './daylight.js';

export function buildStadium({ scene, renderer, grass, boardName = 'ANADOLU HİSARI' }) {
  // ---------- lighting ----------
  const { sky, sun } = daylight();
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 160 });
  scene.add(sky, sun, sun.target);

  const toonRamp = (() => {
    const t = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
  })();
  const noOutline = m => { m.userData.outlineParameters = { visible: false }; return m; };

  // ---------- pitch (105 x 68, x along length) ----------
  const PL = 105, PW = 68;
  function pitchTexture() {
    const W = 2048, H = 1440, sx = W / 120, sz = H / 84;     // texture covers 120 x 84 m
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? paintColors.paletteGreen_43 : paintColors.paletteGreen_39; g.fillRect(i * 5 * sx, 0, 5 * sx + 1, H); }
    const X = x => (x + 60) * sx, Z = z => (z + 42) * sz;
    g.strokeStyle = paintColors.paletteNeutral_96_6; g.lineWidth = 0.13 * sx; g.fillStyle = paintColors.paletteNeutral_96_6;
    g.strokeRect(X(-52.5), Z(-34), PL * sx, PW * sz);
    g.beginPath(); g.moveTo(X(0), Z(-34)); g.lineTo(X(0), Z(34)); g.stroke();
    const ell = (x, z, r, a0 = 0, a1 = Math.PI * 2) => { g.beginPath(); g.ellipse(X(x), Z(z), r * sx, r * sz, 0, a0, a1); g.stroke(); };
    ell(0, 0, 9.15);
    for (const s of [-1, 1]) {
      const gx = 52.5 * s;
      g.strokeRect(X(Math.min(gx, gx - s * 16.5)), Z(-20.16), 16.5 * sx, 40.32 * sz);
      g.strokeRect(X(Math.min(gx, gx - s * 5.5)), Z(-9.16), 5.5 * sx, 18.32 * sz);
      g.beginPath(); g.ellipse(X(gx - s * 11), Z(0), 0.22 * sx, 0.22 * sz, 0, 0, 7); g.fill();
      const a = Math.acos(5.5 / 9.15);
      ell(gx - s * 11, 0, 9.15, s > 0 ? Math.PI - a : -a, s > 0 ? Math.PI + a : a);
      g.save(); g.beginPath(); g.rect(X(-52.5), Z(-34), PL * sx, PW * sz); g.clip();
      for (const zs of [-1, 1]) ell(gx, 34 * zs, 1, 0, Math.PI * 2);
      g.restore();
    }
    g.beginPath(); g.ellipse(X(0), Z(0), 0.22 * sx, 0.22 * sz, 0, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }
  function addPlayingSurface() {
    const turf = grass ? layBroadcastGrass(scene, grass) : null;
    const material = grass ? new THREE.ShadowMaterial({ opacity: .36 })
      : new THREE.MeshToonMaterial({ map: pitchTexture(), gradientMap: toonRamp });
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(120, 84), noOutline(material));
    if (grass) pitch.position.y = .002;
    pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true; scene.add(pitch);
    return { turf, shade: material };
  }
  const playingSurface = addPlayingSurface();
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(260, 220), noOutline(new THREE.MeshBasicMaterial({ color: paintColors.paletteGreen_29 })));
  apron.rotation.x = -Math.PI / 2; apron.position.y = -0.02; scene.add(apron);

  // corner flags
  for (const xs of [-1, 1]) for (const zs of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), new THREE.MeshToonMaterial({ color: paintColors.paletteNeutral_98_4, gradientMap: toonRamp }));
    pole.position.set(52.5 * xs, 0.75, 34 * zs); pole.layers.enable(1); scene.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.32), noOutline(new THREE.MeshBasicMaterial({ color: paintColors.paletteAmber_50, side: THREE.DoubleSide })));
    flag.position.set(52.5 * xs + 0.22, 1.33, 34 * zs); scene.add(flag);
  }

  // goal at x = +52.5
  const nets = [];
  for (const GS of [1, -1]) {
    const m = new THREE.MeshToonMaterial({ color: paintColors.paletteNeutral_100_8, gradientMap: toonRamp });
    // The frame stands where the match has it, so that a ball that comes off it is seen to touch it.
    const { goalWidth, goalHeight, goalPostRadius: r, length } = MATCH_SIM_DATA.pitch, line = GS * length / 2, half = goalWidth / 2;
    const bar = (metres, { x, y, z }) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, metres, 14), m); b.position.set(x, y, z); b.castShadow = true; b.layers.enable(1); scene.add(b); return b; };
    for (const side of [-1, 1]) bar(goalHeight + 2 * r, { x: line, y: goalHeight / 2 + r, z: side * (half + r) });
    bar(goalWidth + 2 * r, { x: line, y: goalHeight + r, z: 0 }).rotation.x = Math.PI / 2;
    const { depthMetres, backHeightMetres: H } = BALL_DATA.net, pts = [], X0 = line + GS * r, X1 = line + GS * depthMetres;
    for (let z = -half; z <= half + 0.001; z += 0.3) { pts.push(X0, goalHeight, z, X1, H, z, X1, H, z, X1, 0, z); }
    for (let y = 0; y <= H; y += 0.3) pts.push(X1, y, -half, X1, y, half);
    // a finer mesh than before so a ball can bulge it
    for (let z = -half; z <= half + 0.001; z += 0.3) for (let y = 0; y < H; y += 0.2) pts.push(X1, y, z, X1, y + 0.2, z);
    const net = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)),
      new THREE.LineBasicMaterial({ color: paintColors.paletteNeutral_100_8, transparent: true, opacity: .55 }));
    net.userData = { GS, rest: Float32Array.from(pts) };
    nets.push(net); scene.add(net);
  }

  // ---------- stands, boards, crowd ----------
  const boardCanvas = document.createElement('canvas'); boardCanvas.width = 2048; boardCanvas.height = 64;
  const boardClones = [];
  function drawBoards() {
    const c = boardCanvas, g = c.getContext('2d');
    const blocks = [[paintColors.paletteSky_48, 'FOOTSTEPS'], [paintColors.paletteSky_74_2, boardName], [paintColors.paletteCoral_54_2, 'HİSAR ENERJİ'], [paintColors.paletteMagenta_59, 'KULÜP TV'], [paintColors.paletteSky_12_7, 'FOOTSTEPS']];
    const w = c.width / blocks.length;
    blocks.forEach(([col, txt], i) => {
      g.fillStyle = col; g.fillRect(i * w, 0, w, 64);
      g.fillStyle = col === paintColors.paletteSky_74_2 ? paintColors.paletteSky_12_7 : paintColors.paletteNeutral_100_8;
      g.font = '800 38px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, i * w + w / 2, 34);
    });
    for (const t of boardClones) t.needsUpdate = true;
  }
  drawBoards();

  const advertising = SIM_VIEW_DATA.advertisingBoards;
  function board(len, x, z, rotY) {
    const tex = new THREE.CanvasTexture(boardCanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(len / 40, 1); boardClones.push(tex);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(len, advertising.height), noOutline(new THREE.MeshBasicMaterial({ map: tex })));
    b.position.set(x, advertising.height / 2, z); b.rotation.y = rotY; scene.add(b);
  }
  board(advertising.touchlineLength, 0, advertising.farTouchline, 0);
  board(advertising.goalLineLength, advertising.goalLine, 0, -Math.PI / 2);
  board(advertising.goalLineLength, -advertising.goalLine, 0, Math.PI / 2);

  const { crowdMat, flagMat, buildCrowd } = createTerraces(scene,'stadium');

  // the net gives where the ball hit it and ripples out for a second (hit = runtime S.netHit)
  function updateNets(hit, t) {
    for (const net of nets) {
      const { GS, rest } = net.userData, a = net.geometry.attributes.position, mine = hit && Math.sign(hit.x) === GS;
      const age = mine ? t - hit.t : 99;
      if (age > 1.6) { if (net.userData.moved) { a.array.set(rest); a.needsUpdate = true; net.userData.moved = false; } continue; }
      const amp = Math.min(0.55, 0.03 * hit.v) * Math.exp(-age * 3.2), wob = Math.cos(age * 16);
      for (let i = 0; i < a.count; i++) {
        const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
        const depth = Math.min(1, Math.max(0, (Math.abs(x) - 52.6) / 2));         // the frame never moves
        if (depth <= 0) { a.array[i * 3] = x; continue; }
        const r2 = (y - hit.y) ** 2 + (z - hit.z) ** 2, f = Math.exp(-r2 / 1.1) * depth;
        a.array[i * 3] = x + GS * amp * f * (0.6 + 0.4 * wob);
        a.array[i * 3 + 1] = y - amp * 0.25 * f * Math.max(0, wob);
      }
      a.needsUpdate = true; net.userData.moved = true;
    }
  }
  return { sun, ...playingSurface, toonRamp, noOutline, crowdMat, flagMat, buildCrowd, updateNets };
}
