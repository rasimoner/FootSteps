// V7.9 star replay: the last few seconds of the pitch are kept (every player's body and the ball), so a
// special move can be shown again straight away, slowly, from a close camera. Only the picture is
// replayed: the match itself (engine, director, clock) waits while it plays.
import * as THREE from 'three';
import { BOOT_VALUES, placeBoots, writeBoots } from './replay-boots.js';

// What a kept picture has of a player: he was not there, was posed for it, or still had the pose of an earlier one.
const GONE = 0, POSED = 1, RESTED = 2;

function stateNow(player, { isPosedFor }) {
  if (!player.model.visible || player.offPitch) return GONE;
  return player.sceneRested > 0 || isPosedFor?.(player) === false ? RESTED : POSED;
}

export function createReplay({ frames = 360, minDt = 1 / 100 } = {}) {
  const times = new Float64Array(frames), recs = new Map(), ballRec = new Float32Array(frames * 7);
  let head = 0, count = 0;
  const layout = p => {
    let r = recs.get(p.key);
    if (!r) {
      const bones = Object.values(p.bones), boots = 3 + 4 + 3 + bones.length * 4, stride = boots + BOOT_VALUES + 1;
      r = { bones, boots, stride, hips: p.bones.Hips, data: new Float32Array(frames * stride) };
      recs.set(p.key, r);
    }
    return r;
  };
  const arr = [0, 0, 0, 0];

  function tooSoon(time, force) {
    const elapsed = time - times[(head - 1 + frames) % frames];
    return count && (elapsed <= 0 || (!force && elapsed < minDt));
  }

  // one frame of the pitch as it is drawn now (call after the bodies are posed); `isPosedFor` tells who of them was posed for that very moment
  function record(rt, ballMesh, force = false) {
    const t = rt.S.t;
    if (tooSoon(t, force)) return;
    const i = head;
    times[i] = t;
    for (const p of rt.players) {
      const r = layout(p), d = r.data, o = i * r.stride, m = p.model;
      d[o] = m.position.x; d[o + 1] = m.position.y; d[o + 2] = m.position.z;
      d[o + 3] = m.quaternion.x; d[o + 4] = m.quaternion.y; d[o + 5] = m.quaternion.z; d[o + 6] = m.quaternion.w;
      const h = r.hips.position; d[o + 7] = h.x; d[o + 8] = h.y; d[o + 9] = h.z;
      let k = o + 10;
      for (const b of r.bones) { d[k++] = b.quaternion.x; d[k++] = b.quaternion.y; d[k++] = b.quaternion.z; d[k++] = b.quaternion.w; }
      writeBoots(p, d, o + r.boots);
      d[o + r.stride - 1] = stateNow(p, rt);
    }
    // a player not on the pitch in this frame (added later, or gone) is hidden in it
    for (const [key, r] of recs) if (!rt.players.some(p => p.key === key)) r.data[i * r.stride + r.stride - 1] = GONE;
    const b = i * 7, bq = ballMesh.quaternion;
    ballRec[b] = rt.ball.p.x; ballRec[b + 1] = rt.ball.p.y; ballRec[b + 2] = rt.ball.p.z;
    ballRec[b + 3] = bq.x; ballRec[b + 4] = bq.y; ballRec[b + 5] = bq.z; ballRec[b + 6] = bq.w;
    head = (head + 1) % frames; count = Math.min(frames, count + 1);
  }
  const at = k => (head - count + k + frames * 2) % frames;
  const span = () => count ? [times[at(0)], times[at(count - 1)]] : [0, 0];
  // the two kept frames around sim time t, and how far between them
  function find(t) {
    let lo = 0, hi = count - 1;
    if (t <= times[at(0)]) return [at(0), at(0), 0];
    if (t >= times[at(hi)]) return [at(hi), at(hi), 0];
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (times[at(mid)] <= t) lo = mid; else hi = mid; }
    const a = at(lo), b = at(hi), ta = times[a], tb = times[b];
    return [a, b, tb > ta ? (t - ta) / (tb - ta) : 0];
  }
  const stateOf = (r, i) => r.data[i * r.stride + r.stride - 1];
  // The two pictures around `t` he was posed for, seeking on from the two that were found for everybody.
  function posedAround(r, [i, j, k], t) {
    if (stateOf(r, i) !== RESTED && stateOf(r, j) !== RESTED) return [i, j, k];
    const from = posedFrom(r, i, -1), to = posedFrom(r, j, 1), a = from ?? to ?? i, b = to ?? from ?? j;
    return [a, b, times[b] > times[a] ? (t - times[a]) / (times[b] - times[a]) : 0];
  }
  function posedFrom(r, start, way) {
    for (let order = (start - at(0) + frames) % frames; order >= 0 && order < count; order += way) if (stateOf(r, at(order)) !== RESTED) return at(order);
    return null;
  }
  const lerp = (d, a, b, k) => d[a] + (d[b] - d[a]) * k;
  function slerpInto(target, d, a, b, k) { THREE.Quaternion.slerpFlat(arr, 0, d, a, d, b, k); target.set(arr[0], arr[1], arr[2], arr[3]); }

  // put the pitch back as it was at sim time t
  function apply(rt, ballMesh, t) {
    const found = find(t), [i, j, k] = found;
    for (const p of rt.players) {
      const r = recs.get(p.key); if (!r) { p.model.visible = false; continue; }
      const [from, to, share] = posedAround(r, found, t);
      const d = r.data, a = from * r.stride, b = to * r.stride, m = p.model;
      const vis = stateOf(r, from) !== GONE && stateOf(r, to) !== GONE;
      m.visible = vis; if (!vis) continue;
      m.position.set(lerp(d, a, b, share), lerp(d, a + 1, b + 1, share), lerp(d, a + 2, b + 2, share));
      slerpInto(m.quaternion, d, a + 3, b + 3, share);
      r.hips.position.set(lerp(d, a + 7, b + 7, share), lerp(d, a + 8, b + 8, share), lerp(d, a + 9, b + 9, share));
      let o = 10;
      for (const bone of r.bones) { slerpInto(bone.quaternion, d, a + o, b + o, share); o += 4; }
      placeBoots(p, d, { from: a + r.boots, to: b + r.boots, share });
    }
    const a = i * 7, b = j * 7;
    ballMesh.position.set(lerp(ballRec, a, b, k), lerp(ballRec, a + 1, b + 1, k), lerp(ballRec, a + 2, b + 2, k));
    slerpInto(ballMesh.quaternion, ballRec, a + 3, b + 3, k);
    return ballMesh.position;
  }
  // where a player stood at sim time t
  function posOf(key, t, out = new THREE.Vector3()) {
    const r = recs.get(key); if (!r || !count) return null;
    const [i, j, k] = posedAround(r, find(t), t), d = r.data, a = i * r.stride, b = j * r.stride;
    return out.set(lerp(d, a, b, k), 0, lerp(d, a + 2, b + 2, k));
  }
  function clear() { head = count = 0; recs.clear(); }
  return { record, apply, posOf, span, clear, get count() { return count; } };
}

// what the replay card says about each move
export const STAR_MOVES = {
  stepover: { name: 'MAKAS', line: 'Ayak topun önünden döner, top yerinde kalır: savunmacı yanlış tarafa gider.' },
  nutmeg: { name: 'BACAK ARASI', line: 'Savunmacı ayaklarını açınca top tam aradan geçer.' },
  elastico: { name: 'ELASTICO', line: 'Dış ayakla dışarı, aynı ayakla içeri: tek ayakla iki dokunuş.' },
  nolook: { name: 'BAKMADAN PAS', line: 'Başı bir yana bakarken pas öbür yana gider.' },
  cruyff: { name: 'CRUYFF DÖNÜŞÜ', line: 'Vuracakmış gibi yapar, topu destek ayağının arkasından çekip döner.' },
  croqueta: { name: 'LA CROQUETA', line: 'Top bir ayaktan öbür ayağa kayar: iki dokunuşta adamın yanından sıyrılır.' },
  roulette: { name: 'MARSİLYA DÖNÜŞÜ', line: 'Topun üstünde tam tur döner, iki tabanla sürükleyip adamı geçer.' },
  flairnutmeg: { name: 'FLAIR BACAK ARASI', line: 'Arkasını döner, topu topukla adamın bacak arasından geçirir.' },
  rainbow: { name: 'GÖKKUŞAĞI', line: 'Topu topuğuyla arkadan kendi başının ve rakibin üstünden aşırtır.' },
  sombrero: { name: 'AŞIRTMA ÇALIM', line: 'Karşısındaki adamın başının üstünden aşırtır, arkasında yakalar.' },
  juggle: { name: 'SEKTİRİP GEÇME', line: 'Topu havaya kaldırır, havadayken bir daha dokunup uzanan bacağın üstünden geçer.' },
  pirouette: { name: 'BERGKAMP DÖNÜŞÜ', line: 'Sırtı kaleye dönük, ilk dokunuşla topu adamın bir yanından geçirir, kendisi öbür yanından döner.' },
  backheel: { name: 'TOPUK PASI', line: 'Sırtı pasa dönükken topun üstünden basar, topukla arkadaşına bırakır.' },
  rabona: { name: 'RABONA', line: 'Vuran ayak destek ayağının arkasından dolanıp topa vurur.' },
  trap: { name: 'AYAKLA ÖLDÜRME', line: 'Gökten düşen topu ayağıyla karşılar, tek dokunuşta ayağının dibine indirir.' },
  panenka: { name: 'PANENKA', line: 'Kaleci köşeye uçarken penaltıyı ortadan yavaşça aşırtır.' },
  chip: { name: 'KALECİYİ AŞIRTMA', line: 'Kalecisi çıkınca topu yumuşakça başının üstünden aşırtır.' },
  bicycle: { name: 'RÖVEŞATA', line: 'Kaleye sırtı dönük, havalanıp başının üstünden vurur.' },
  scorpion: { name: 'AKREP VURUŞU', line: 'Top üstüne düşerken öne atlar, bacakları sırtının üstünden kıvrılır ve topukla topu geri çıkarır.' },
  pensave: { name: 'PENALTI KURTARIŞI', line: 'Çizgide bekler, vuruş anında doğru köşeye uçar ve penaltıyı çıkarır.' },
  starsave: { name: 'YILDIZ KURTARIŞ', line: 'Köşeye uçar, eldiveninin ucuyla topu kalenin dışına çıkarır.' },
  flairpass: { name: 'MAKASLA PAS', line: 'Makasın ortasında pası çıkarır: savunmacı çalımı beklerken top arkadaşına gider.' },
};
