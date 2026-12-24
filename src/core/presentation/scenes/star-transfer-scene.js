import { paintColors } from '../../paint-colors.generated.js';
// Yıldız transfer sahnesi (3D): out of the tunnel in front of a full stand, then his best special move.
// A small stage of its own (show-stage.js, shared with "İzle"): the stadium, a full crowd, the star, one
// team-mate, one opponent and the keepers, and the director that plays the special moves.
import * as THREE from 'three';
import { V } from '../match3d/newview/runtime.js';
import { createBroadcastCamera } from '../match3d/newview/camera.js';
import { presentation } from '../registry.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { aimSun, drawBall, fitCanvas, loadFootballers, openShowStage, releaseShowStage, renderStage, setCrowdExcite, stageShow } from './show-stage.js';

// timings (seconds): the whole scene stays short on a phone
export const TIMES = { walk: 6.2, cheer: 2.2, fade: 0.35, showMax: 12, after: 1.6, closing: 4, cap: 40 };
// V7.9.8 the tunnel is a real corridor (about 7.5 m deep, lit, the club stripe along the walls, a bright
// doorway at the far end) instead of a black hole: the stand's backing is clipped where it would cut through it
const TUNNEL_Z = 37.4, TUNNEL_END = 44.9, TUNNEL_W = 4.4, TUNNEL_H = 3.0, WALK_FROM = 42.6, WALK_TO = 31;

const css = `.sts{position:fixed;inset:0;z-index:1200;background:${paintColors.paletteNeutral_6};overflow:hidden;touch-action:none}
.sts canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sts-fade{position:absolute;inset:0;background:${paintColors.paletteNeutral_0_29};opacity:1;transition:opacity .35s;pointer-events:none}
.sts-fade.off{opacity:0}
.sts-vig{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 90px 12px ${paintColors.paletteNeutral_0_22}}
.sts-top{position:absolute;left:max(12px,env(safe-area-inset-left,0px));top:calc(env(safe-area-inset-top,0px) + 12px);display:flex;border-radius:5px;overflow:hidden;font:800 12px/1 -apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:.08em;box-shadow:0 2px 8px ${paintColors.paletteNeutral_0_27}}
.sts-top span{background:${paintColors.paletteAmber_57_3};color:${paintColors.paletteSky_7_4};padding:6px 9px}.sts-top b{background:${paintColors.paletteSky_7_11};color:${paintColors.paletteAmber_57_3};padding:6px 8px}
.sts-card{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 9%);transform:translateX(-50%);width:min(400px,calc(100% - 24px));text-align:center;color:${paintColors.paletteNeutral_100_39};font-family:-apple-system,BlinkMacSystemFont,sans-serif;opacity:0;transition:opacity .4s,transform .4s;pointer-events:none}
.sts-card.on{opacity:1}
.sts-card strong{display:inline-block;transform:skewX(-8deg);background:${paintColors.paletteAmber_57_3};color:${paintColors.paletteSky_7_4};font-weight:900;font-size:clamp(20px,7vw,30px);letter-spacing:.05em;padding:2px 14px;box-shadow:0 3px 12px ${paintColors.paletteNeutral_0_28};text-transform:uppercase}
.sts-card em{display:block;margin-top:7px;font-style:normal;font-weight:800;font-size:15px;letter-spacing:.06em;text-shadow:0 1px 4px ${paintColors.paletteNeutral_0_29}}
.sts-card em i{font-style:normal;color:${paintColors.paletteAmber_57_3}}
.sts-card span{display:block;margin-top:4px;font-size:14px;font-weight:500;text-shadow:0 1px 4px ${paintColors.paletteNeutral_0_29};color:${paintColors.paletteSky_93}}
.sts-close{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(340px,calc(100% - 32px));background:${paintColors.paletteSky_7_10};border:1px solid ${paintColors.paletteAmber_57_8};border-radius:14px;padding:16px;color:${paintColors.paletteNeutral_96_4};text-align:center;font-family:-apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 8px 30px ${paintColors.paletteNeutral_0_26}}
.sts-close small{color:${paintColors.paletteAmber_57_3};font-weight:800;letter-spacing:.1em}.sts-close h3{margin:6px 0 4px;font-size:19px}.sts-close p{margin:0 0 12px;color:${paintColors.paletteSky_71};font-size:13px}
.sts-close button{font:700 15px/1 -apple-system,BlinkMacSystemFont,sans-serif;min-height:44px;padding:0 18px;border-radius:10px;border:1px solid ${paintColors.paletteNeutral_100_31};background:${paintColors.paletteSky_16_2};color:${paintColors.paletteNeutral_96_4};cursor:pointer;touch-action:manipulation}
.sts-close i{display:block;height:3px;margin-top:12px;border-radius:2px;background:${paintColors.paletteNeutral_100_36};overflow:hidden}.sts-close i b{display:block;height:100%;width:100%;background:${paintColors.paletteAmber_57_3};transform-origin:left;transition:transform linear}
.sts-load{position:absolute;inset:0;display:grid;place-items:center;color:${paintColors.paletteGreen_85};font:600 15px -apple-system,BlinkMacSystemFont,sans-serif;background:${paintColors.paletteMint_10_5}}
@media (prefers-reduced-motion:reduce){.sts-fade,.sts-card{transition:none}}`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// takes the seats out of the stand where the tunnel goes, so no fan sits inside it
export function clearTunnelSeats(meshes) {
  let n = 0;
  for (const m of meshes || []) {
    const a = m?.geometry?.attributes?.aPos; if (!a) continue;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      if (Math.abs(x) < 2.8 && z > TUNNEL_Z && z < TUNNEL_END + 3 && y < 3.8) { a.setY(i, -80); n++; }
    }
    a.needsUpdate = true;
  }
  return n;
}

function tunnelTexture(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// the stand's dark backing (one sloped plane per stand) would cut through the corridor: it is clipped inside
// the tunnel's box only (the other stands never reach it)
export function clipStandForTunnel(scene, renderer) {
  const planes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -(TUNNEL_W / 2 + 0.05)), new THREE.Plane(new THREE.Vector3(-1, 0, 0), -(TUNNEL_W / 2 + 0.05)),
    new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TUNNEL_H + 0.05)), new THREE.Plane(new THREE.Vector3(0, 0, -1), TUNNEL_Z - 0.1),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -(TUNNEL_END + 0.2)),
  ];
  const mats = new Set();
  scene.traverse(o => { const m = o.material; if (o.isMesh && m?.isMeshBasicMaterial && m.side === THREE.DoubleSide && m.color?.getHexString() === '232a36') mats.add(m); });
  for (const m of mats) { m.clippingPlanes = planes; m.clipIntersection = true; m.needsUpdate = true; }
  renderer.localClippingEnabled = true;
  return mats.size;
}

function buildTunnel(scene, stadium, club) {
  const g = new THREE.Group(), depth = TUNNEL_END - TUNNEL_Z, mid = TUNNEL_Z + depth / 2, W = TUNNEL_W, H = TUNNEL_H;
  const basic = (opts) => stadium.noOutline(new THREE.MeshBasicMaterial(opts));
  const lamps = Math.round(depth / 1.25);
  // walls: panels, the club's stripe at hip height, light falling off with depth (u runs from the mouth inwards)
  const wallTex = tunnelTexture(512, 192, (x, w, h) => {
    const grad = x.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, paintColors.paletteSky_40); grad.addColorStop(0.55, paintColors.paletteSky_27); grad.addColorStop(1, paintColors.paletteSky_19_3);
    x.fillStyle = grad; x.fillRect(0, 0, w, h);
    for (let i = 0; i < lamps; i++) {           // a pool of light on the wall under each ceiling lamp
      const cx = (i + 0.5) / lamps * w, r = x.createRadialGradient(cx, 0, 4, cx, 0, h * 0.75);
      r.addColorStop(0, paintColors.paletteCoral_90); r.addColorStop(1, paintColors.paletteCoral_90_2); x.fillStyle = r; x.fillRect(cx - h, 0, h * 2, h);
    }
    x.fillStyle = club.primaryColor; x.fillRect(0, h * 0.56, w, h * 0.12);
    x.fillStyle = club.secondaryColor; x.fillRect(0, h * 0.68, w, h * 0.03);
    x.fillStyle = paintColors.paletteNeutral_0_15; for (let i = 1; i < 8; i++) x.fillRect(i / 8 * w - 1, 0, 2, h * 0.56);
    const fall = x.createLinearGradient(0, 0, w, 0); fall.addColorStop(0, paintColors.paletteNeutral_0_17); fall.addColorStop(1, paintColors.paletteNeutral_0_18); x.fillStyle = fall; x.fillRect(0, 0, w, h);
  });
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(depth, H), basic({ map: wallTex, side: THREE.DoubleSide }));
    wall.rotation.y = sx * Math.PI / 2; wall.position.set(-sx * W / 2, H / 2, mid);
    if (sx > 0) wall.scale.x = -1;           // (both walls read mouth → back the same way)
    g.add(wall);
  }
  // ceiling with a row of lamps, floor with a runner and the lamps' light pools
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, depth), basic({ color: paintColors.paletteSky_15_5 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, mid); g.add(ceil);
  const lampMat = basic({ color: paintColors.paletteCoral_92 });
  for (let i = 0; i < lamps; i++) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.22), lampMat); lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, H - 0.01, TUNNEL_Z + (i + 0.5) / lamps * depth); g.add(lamp);
  }
  const floorTex = tunnelTexture(128, 512, (x, w, h) => {
    x.fillStyle = paintColors.paletteSky_19_4; x.fillRect(0, 0, w, h);
    x.fillStyle = paintColors.paletteSky_26; x.fillRect(w * 0.22, 0, w * 0.56, h);
    for (let i = 0; i < lamps; i++) {
      const cy = (i + 0.5) / lamps * h, r = x.createRadialGradient(w / 2, cy, 2, w / 2, cy, w * 0.6);
      r.addColorStop(0, paintColors.paletteCoral_89); r.addColorStop(1, paintColors.paletteCoral_89_2); x.fillStyle = r; x.fillRect(0, cy - w, w, w * 2);
    }
    const fall = x.createLinearGradient(0, 0, 0, h); fall.addColorStop(0, paintColors.paletteNeutral_0_17); fall.addColorStop(1, paintColors.paletteNeutral_0_19); x.fillStyle = fall; x.fillRect(0, 0, w, h);
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, depth + 0.1), basic({ map: floorTex })); floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.015, mid); g.add(floor);
  // the far end: a lit doorway to the dressing rooms
  const backTex = tunnelTexture(256, 192, (x, w, h) => {
    x.fillStyle = paintColors.paletteSky_18_4; x.fillRect(0, 0, w, h);
    const glow = x.createRadialGradient(w / 2, h * 0.6, 8, w / 2, h * 0.6, w * 0.55); glow.addColorStop(0, paintColors.paletteCoral_87); glow.addColorStop(1, paintColors.paletteCoral_87_2);
    x.fillStyle = glow; x.fillRect(0, 0, w, h);
    x.fillStyle = paintColors.paletteCoral_91; x.fillRect(w * 0.36, h * 0.2, w * 0.28, h * 0.8);
    x.fillStyle = club.primaryColor; x.fillRect(w * 0.33, h * 0.14, w * 0.34, h * 0.06);
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), basic({ map: backTex })); back.rotation.y = Math.PI; back.position.set(0, H / 2, TUNNEL_END); g.add(back);
  // the mouth: the stand's face round it, the club's posts and its name above
  // (a concrete face, not a black slab when the camera turns round him; its inner sides sit just behind the
  // corridor's walls, where they used to flicker against them)
  const wallMat = stadium.noOutline(new THREE.MeshToonMaterial({ color: paintColors.paletteSky_32_2, gradientMap: stadium.toonRamp }));
  for (const [w, h, x, y] of [[6, 4.6, -5.25, 2.3], [6, 4.6, 5.25, 2.3], [4.6, 1.6, 0, 3.85]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.2), wallMat); b.position.set(x, y, TUNNEL_Z + 0.6); b.receiveShadow = true; g.add(b);
  }
  const clubMat = new THREE.MeshToonMaterial({ color: club.primaryColor, gradientMap: stadium.toonRamp });
  for (const x of [-2.35, 2.35]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.1, 0.4), clubMat); p.position.set(x, 1.55, TUNNEL_Z - 0.05); p.castShadow = true; g.add(p); }
  const signTex = tunnelTexture(512, 96, (x2) => {
    x2.fillStyle = club.primaryColor; x2.fillRect(0, 0, 512, 96); x2.fillStyle = club.secondaryColor; x2.fillRect(0, 84, 512, 12);
    x2.font = '900 52px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(String(club.name || '').toLocaleUpperCase('tr'), 256, 44, 490);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 0.95), basic({ map: signTex })); sign.rotation.y = Math.PI; sign.position.set(0, 3.55, TUNNEL_Z - 0.03); g.add(sign);
  // the tunnel belongs to the stand: once he is out on the grass both go soft behind him
  g.traverse(part => part.layers.set(SIM_VIEW_DATA.backdrop.layer));
  scene.add(g);
  return g;
}

function screenTilt(p, camera) {
  if (!p) return null;
  const head = p.bones.Head.getWorldPosition(new THREE.Vector3()).project(camera);
  const feet = p.bones.LeftFoot.getWorldPosition(new THREE.Vector3()).add(p.bones.RightFoot.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5).project(camera);
  const dx = (head.x - feet.x) * camera.aspect, dy = head.y - feet.y;
  return Math.atan2(dx, dy) * 180 / Math.PI;
}
// world-space: head above the hips (1), level (0) or below them (-1)
function uprightness(p) {
  const head = p.bones.Head.getWorldPosition(new THREE.Vector3()), hips = p.bones.Hips.getWorldPosition(new THREE.Vector3());
  const d = head.sub(hips); return d.y / Math.max(1e-6, d.length());
}

/* opts: { player:{id,name,no,pos,keeper}, move, moveName, stars, excite (0..1), club:{name,primaryColor,secondaryColor,shortName}, closing }
   resolves { closed:true } after the closing note, { done:true } without it, or null when 3D is not available */
export function playStarTransferScene(opts) {
  return new Promise(resolve => {
    const root = document.createElement('div'); root.className = 'sts';
    root.innerHTML = `<style>${css}</style><canvas aria-label="Yıldız transfer sahnesi"></canvas><div class="sts-vig"></div><div class="sts-top"><span>SAHAYA ÇIKIŞ</span><b>${esc(opts.club.shortName || '')}</b></div>
<div class="sts-card"><strong>${esc(opts.player.name)}</strong><em>#${esc(opts.player.no)} • <i>${'★'.repeat(opts.stars || 4)}</i></em><span>${esc(opts.club.name)} taraftarı yeni yıldızını selamlıyor</span></div>
<div class="sts-fade"></div><div class="sts-load">Tribünler doluyor…</div>`;
    document.body.append(root); document.documentElement.classList.add('nv-lock');
    const canvas = root.querySelector('canvas'), fadeEl = root.querySelector('.sts-fade'), cardEl = root.querySelector('.sts-card'), topEl = root.querySelector('.sts-top span'), loadEl = root.querySelector('.sts-load');
    let raf = null, finished = false, stage = null;
    const finish = result => {
      if (finished) return; finished = true;
      if (raf) cancelAnimationFrame(raf);
      releaseShowStage(stage);
      document.documentElement.classList.remove('nv-lock'); root.remove();
      resolve(result);
    };
    stage = openShowStage(canvas, opts.club);
    if (!stage) { finish(null); return; }
    const { renderer, scene, camera, stadium } = stage;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); finish(null); });
    clearTunnelSeats(stage.crowd);
    buildTunnel(scene, stadium, opts.club);
    clipStandForTunnel(scene, renderer);
    const ballObj = stage.ball;

    loadFootballers().then(assets => {
      if (finished) return;
      let autoCam = { mode: 'tv', a: null, b: null }, simSlow = 1, excite = 0.2;
      const { rt, director, star } = stageShow(stage, { assets, player: opts.player, move: opts.move, club: opts.club, hooks: {
        excite: v => { excite = Math.max(excite, v); },
        // (the far TV picture is for matches: here the camera stays close on the move)
        cam: (mode, a = null, b = null, hard = false) => { autoCam = mode === 'tv' ? { mode: 'close', a: star, b: null } : { mode, a, b }; if (hard) cut = true; },
        slow: s => { simSlow = s < 1 ? 0.5 : 1; },
      } });
      const broadcast = createBroadcastCamera(camera);
      let cut = true, phase = 'walk', phaseT = 0, total = 0, last = performance.now();
      const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
      const setExcite = v => setCrowdExcite(stage, v);

      // walk: only the star, from the dark of the tunnel onto the grass, towards the camera
      for (const p of rt.players) p.model.visible = p === star;
      ballObj.mesh.visible = ballObj.shadow.visible = false;
      rt.place(star, V(0, 0, WALK_FROM), Math.PI);
      const walkSpeed = (WALK_FROM - WALK_TO) / TIMES.walk;
      // (straight down the middle of the tunnel towards the camera: a sideways drift read as him falling over)
      star.drive = { pos: t => V(0, 0, Math.max(WALK_TO, WALK_FROM - (t - t0) * walkSpeed)), heading: () => Math.PI };
      const t0 = rt.S.t;
      loadEl.remove();
      requestAnimationFrame(() => fadeEl.classList.add('off'));

      function startShow() {
        phase = 'show'; phaseT = 0;
        star.drive = null;
        for (const p of rt.players) p.model.visible = true;
        ballObj.mesh.visible = ballObj.shadow.visible = true;
        const ok = director.stage(opts.move);
        rt.S.t += 1 / 120; director.update();          // the stage is set before the picture comes back
        const other = rt.players.find(p => p.side === 'opp' && p.role !== 'GK');
        const gk = rt.players.find(p => p.side === 'user' && p.role === 'GK');
        autoCam = opts.player.keeper ? (opts.move === 'scorpion' ? { mode: 'side', a: other, b: gk } : { mode: 'close', a: gk, b: null }) : { mode: 'close', a: star, b: other };
        cut = true; topEl.textContent = 'GÖSTERİ';
        cardEl.querySelector('span').textContent = opts.moveName || '';
        cardEl.classList.add('on');
        if (!ok) phase = 'after';
        fadeEl.classList.add('off');
      }
      function startClosing() {
        phase = 'closing'; phaseT = 0; cardEl.classList.remove('on');
        if (!opts.closing) { finish({ done: true }); return; }
        const box = document.createElement('div'); box.className = 'sts-close';
        box.innerHTML = `<small>KAPANIŞ</small><h3>Kariyer highlight arşivine eklendi</h3><p>${esc(opts.player.name)} • ${esc(opts.moveName || '')}</p><button type="button">Atla ›</button><i><b></b></i>`;
        root.append(box);
        box.querySelector('button').addEventListener('click', () => finish({ closed: true }));
        const bar = box.querySelector('i b'); bar.style.transitionDuration = TIMES.closing + 's'; requestAnimationFrame(() => { bar.style.transform = 'scaleX(0)'; });
      }

      function frame(now) {
        if (finished) return;
        raf = requestAnimationFrame(frame);
        const dtReal = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
        total += dtReal; phaseT += dtReal;
        if (total > TIMES.cap) { finish(opts.closing ? { closed: true } : { done: true }); return; }
        let dt = dtReal;
        if (phase === 'walk') {
          rt.S.t += dt; rt.move(star, dt);
          const out = star.pos.z < TUNNEL_Z - 0.4;
          if (out && !cardEl.classList.contains('on')) cardEl.classList.add('on');
          excite += ((out ? opts.excite : 0.2) - excite) * Math.min(1, dt * 1.5); setExcite(excite);
          // the camera walks backwards in front of him, the stand rising behind: first wide on the tunnel's
          // dark mouth (never inside it), closing in as he comes out onto the grass
          const k = Math.min(1, phaseT / TIMES.walk), e = k * k * (3 - 2 * k), d = 13.5 - 7 * e;
          // (only a little off his line and looking straight at him: from the side and off-centre on a wide lens he leaned)
          wantPos.set(star.pos.x + 0.9 + e * 0.5, 2.3 - e * 0.8, star.pos.z - d);
          wantLook.set(star.pos.x, 1.55 - e * 0.35, star.pos.z + 0.6);
          if (phaseT >= TIMES.walk) { phase = 'cheer'; phaseT = 0; star.drive = null; rt.place(star, star.pos.clone(), Math.PI); rt.startMotion(star, 'cheer'); excite = Math.min(1, opts.excite + 0.15); setExcite(excite); }
        } else if (phase === 'cheer') {
          rt.S.t += dt; rt.move(star, dt);
          // a slow turn round him while he greets the stand
          const a = phaseT / TIMES.cheer * 0.9;
          wantPos.set(star.pos.x + Math.sin(0.35 + a) * 7.2, 1.6 + phaseT * 0.25, star.pos.z - Math.cos(0.35 + a) * 7.2);
          wantLook.set(star.pos.x, 1.3, star.pos.z + 0.5);
          if (phaseT >= TIMES.cheer) { phase = 'fade'; phaseT = 0; fadeEl.classList.remove('off'); cardEl.classList.remove('on'); }
        } else if (phase === 'fade') {
          dt = 0;
          if (phaseT >= TIMES.fade) startShow();
        } else if (phase === 'show' || phase === 'after') {
          dt = dtReal * simSlow;
          const n = Math.max(1, Math.ceil(dt / (1 / 120)));
          for (let i = 0; i < n; i++) { rt.S.t += dt / n; director.update(); for (const p of rt.players) if (!p.offPitch) rt.move(p, dt / n); rt.stepBall(dt / n); rt.contacts(); }
          setExcite(Math.max(opts.excite, Math.min(1, excite)));
          if (phase === 'show' && (!director.staging || phaseT > TIMES.showMax)) { phase = 'after'; phaseT = 0; simSlow = 1; rt.startMotion(star, 'cheer'); autoCam = { mode: 'close', a: star, b: null }; setExcite(1); }
          else if (phase === 'after' && phaseT > TIMES.after) startClosing();
        } else if (phase === 'closing') {
          dt = 0;
          if (phaseT >= TIMES.closing) finish({ closed: true });
        }
        // draw
        for (const p of rt.players) if (!p.offPitch && p.model.visible) rt.pose(p, dt);
        drawBall(stage, rt, dt);
        const aspect = fitCanvas(stage);
        if (phase === 'walk' || phase === 'cheer') {
          if (cut) { camPos.copy(wantPos); camLook.copy(wantLook); cut = false; }
          camPos.lerp(wantPos, Math.min(1, dtReal * 4)); camLook.lerp(wantLook, Math.min(1, dtReal * 5));
          camera.fov = aspect < 1 ? 58 : 44; camera.aspect = aspect; camera.updateProjectionMatrix();
          camera.position.copy(camPos); camera.lookAt(camLook);
          aimSun(stage, camLook);
        } else if (phase !== 'fade') {
          if (cut) { broadcast.cut(); cut = false; }
          broadcast.update(rt, autoCam, dtReal, aspect);
          aimSun(stage, broadcast.look);
        }
        renderStage(stage, { rt, now });
      }
      raf = requestAnimationFrame(frame);
      // automated checks only: where the scene is
      presentation.starScene = { get phase() { return phase; }, get total() { return total; }, get star() { return star && { x: star.pos.x, z: star.pos.z, no: star.no }; }, get excite() { return stadium.crowdMat.uniforms.uExcite.value; }, skipToEnd: () => finish({ closed: true }),
        // how upright he stands on screen (degrees; head over the feet = 0) and where the keeper's head is
        get tilt() { return screenTilt(star, camera); }, players: () => rt.players.map(p => ({ id: p.id, side: p.side, role: p.role, upright: uprightness(p) })) };
    }).catch(e => { console.warn('Yıldız sahnesi', e); finish(null); });
  });
}
