import MATCH_SIM_DATA from '../../data/match-sim.json';
import STAR_RECORDING_DATA from '../../data/star-recording.json';
import { incompleteLegacyStar } from '../../core/match/star-recording-format.js';
import { paintColors } from '../../core/paint-colors.generated.js';
import { escapeHTML } from '../../core/engine/match-support.js';
import { $, header, decorateMainScreen } from './app.js';

const pitch = MATCH_SIM_DATA.pitch;
const ticksToSeconds = MATCH_SIM_DATA.clock.stepSeconds;
const metres = value => value / STAR_RECORDING_DATA.coordinateScale;
const x = value => metres(value) + pitch.length / 2;
const y = value => metres(value) + pitch.width / 2;

function fieldLines() {
  const { length: L, width: W, centerCircleRadius: circle, penaltyDepth: depth, penaltyWidth: width } = pitch;
  return `<rect width="${L}" height="${W}" fill="${paintColors.paletteGreen_29}"/><g fill="none" stroke="${paintColors.paletteNeutral_96_6}" stroke-width=".25" opacity=".85">
  <rect x=".15" y=".15" width="${L-.3}" height="${W-.3}"/><path d="M ${L/2} 0 V ${W}"/><circle cx="${L/2}" cy="${W/2}" r="${circle}"/>
  <rect x="0" y="${(W-width)/2}" width="${depth}" height="${width}"/><rect x="${L-depth}" y="${(W-width)/2}" width="${depth}" height="${width}"/></g>`;
}

function actorDot(row, point, event) {
  const own = row[1] === 'user', star = own && row[0] === event.playerId;
  const color = own ? paintColors.paletteNeutral_100_8 : paintColors.paletteCoral_55;
  return `<g><circle cx="${point.x}" cy="${point.y}" r="${star ? 2.05 : 1.45}" fill="${color}" stroke="${star ? paintColors.paletteAmber_57_9 : paintColors.paletteNeutral_13_4}" stroke-width="${star ? .65 : .25}"/>
  <text x="${point.x}" y="${point.y+.45}" text-anchor="middle" font-size="1.55" fill="${paintColors.paletteNeutral_13_4}">${row[2]}</text></g>`;
}

export function recordedPitchMarkup(recording, index) {
  const frame = recording.frames[Math.min(recording.frames.length - 1, Math.max(0, Math.floor(index)))];
  const dots = recording.roster.map((row, i) => actorDot(row, { x:x(frame[4+i*2]), y:y(frame[5+i*2]) }, recording.event)).join('');
  return `${fieldLines()}${dots}<circle cx="${x(frame[1])}" cy="${y(frame[2])}" r=".9" fill="${paintColors.paletteNeutral_100_8}" stroke="${paintColors.paletteNeutral_13_4}" stroke-width=".3"/>`;
}

function sceneControls(recording) {
  if (!recording.scene?.match) return '';
  return `<div class="row"><button data-recorded-3d data-size="md" class="secondary">3D tekrar</button><span data-recorded-scene-status role="status"></span></div>
    <div data-recorded-scene-host hidden><canvas data-recorded-canvas aria-label="Kaydedilmiş motor kareleriyle 3D tekrar"></canvas>
    <div class="row" role="group" aria-label="Kamera"><button data-recorded-camera="broadcast" data-size="sm" aria-pressed="true">Yayın</button>
    <button data-recorded-camera="player" data-size="sm" aria-pressed="false">Oyuncu arkası</button><button data-recorded-camera="goal" data-size="sm" aria-pressed="false">Kale arkası</button></div></div>`;
}

function replayControls(recording) {
  return `<div class="card hl-recording-controls"><svg data-recorded-pitch viewBox="0 0 ${pitch.length} ${pitch.width}" role="img" aria-label="Gerçek kaydedilmiş oyuncu ve top konumları">${recordedPitchMarkup(recording,0)}</svg>
  ${sceneControls(recording)}<p data-recorded-time aria-live="polite"></p><label>Tekrar konumu <input data-recorded-seek type="range" min="0" max="${recording.frames.length-1}" value="0" step=".01" aria-label="Tekrar konumu"></label>
  <div class="row"><button data-recorded-play data-size="md">▶ Oynat</button><button data-recorded-reset data-size="md" class="secondary">Başa al</button></div>
  <p class="muted">Beyaz: takımımız • Turuncu: rakip • Sarı çerçeve: yıldız oyuncu. Gerçek motor kareleri; varsa 3D görünüm aynı kayıt verilerinden yeniden çizilir.</p></div>`;
}

export function showRecordedHighlight(highlight, labels) {
  const recording = highlight.recording;
  $('#app').innerHTML = `${header(['Highlight arşivi','showHighlights'])}<h1>${recording.scene?.match ? 'Kaydedilmiş maç tekrarı' : 'Kaydedilmiş 2D maç tekrarı'}</h1>
  <p>${escapeHTML(labels.move)} • ${escapeHTML(highlight.playerName)} • ${escapeHTML(labels.line)}</p>${incompleteLegacyStar(recording) ? '<p class=muted>Eski ilk dokunuş kaydı; hareketin tamamlandığı doğrulanmadı.</p>' : ''}${replayControls(recording)}`;
  decorateMainScreen('squad');
  const svg = document.querySelector('[data-recorded-pitch]');
  if (svg) bindRecordedReplay(svg, recording);
}

function bindRecordedReplay(svg, recording) {
  const seek = document.querySelector('[data-recorded-seek]'), play = document.querySelector('[data-recorded-play]');
  const reset = document.querySelector('[data-recorded-reset]'), status = document.querySelector('[data-recorded-time]');
  let index = 0, timer = null, lastTime = null, lastFrame = -1;
  const scene = bindRecordedScene(svg, recording, () => draw(index));
  function draw(value) {
    index = value; seek.value = String(index);
    scene?.draw(index / (recording.frames.length - 1));
    const frameIndex = Math.floor(index);
    if (frameIndex === lastFrame) return;
    lastFrame = frameIndex; svg.innerHTML = recordedPitchMarkup(recording, frameIndex);
    const frame = recording.frames[frameIndex], elapsed = (frame[0] - recording.frames[0][0]) * ticksToSeconds;
    const afterContact = frame[0] >= recording.event.tick;
    status.textContent = `${elapsed.toFixed(1)} sn • Top yüksekliği ${metres(frame[3]).toFixed(2)} m • ${afterContact ? 'Kayıtlı olay sonrası' : 'Kayıtlı olay öncesi'}`;
  }
  function stop() {
    if (timer != null) cancelAnimationFrame(timer);
    lastTime = null; timer = null; play.textContent = '▶ Oynat';
  }
  play.addEventListener('click', () => {
    if (timer != null) { stop(); return; }
    if (index === recording.frames.length - 1) draw(0);
    play.textContent = 'Duraklat';
    timer = requestAnimationFrame(animate);
  });
  function animate(now) {
    if (!svg.isConnected || index >= recording.frames.length - 1) { stop(); return; }
    const advance = lastTime == null ? 0 : (now - lastTime) / (ticksToSeconds * 1000);
    lastTime = now;
    draw(Math.min(recording.frames.length - 1, index + advance));
    timer = requestAnimationFrame(animate);
  }
  seek.addEventListener('input', () => { stop(); draw(Number(seek.value)); });
  reset.addEventListener('click', () => { stop(); draw(0); });
  draw(0);
}

function bindRecordedScene(svg, recording, repaint) {
  const button = document.querySelector('[data-recorded-3d]');
  if (!button) return null;
  const host = document.querySelector('[data-recorded-scene-host]'), canvas = host.querySelector('canvas');
  const status = document.querySelector('[data-recorded-scene-status]'), cameras = [...host.querySelectorAll('[data-recorded-camera]')];
  let controller = null, abort = null, mode = 'broadcast';
  function close() {
    abort?.abort(); abort = null;
    controller?.dispose(); controller = null;
    host.hidden = true; svg.style.display = ''; button.textContent = '3D tekrar';
    status.textContent = '';
  }
  async function open() {
    const current = new AbortController();
    abort = current; button.textContent = '2D’ye dön'; status.textContent = '3D hazırlanıyor…';
    try {
      const module = await import('../../core/presentation/sim/archive-star-scene.js');
      const opened = await module.openRecordedStarScene(canvas, recording, current.signal);
      if (current.signal.aborted || !svg.isConnected) { opened.dispose(); return; }
      controller = opened;
      showRecordedScene({ host, svg, status });
      repaint();
    } catch (error) {
      if (current.signal.aborted) return;
      console.warn('Archived 3D replay unavailable', error);
      close(); status.textContent = '3D açılamadı. Gerçek 2D kayıt korunuyor.';
    }
  }
  button.addEventListener('click', () => abort ? close() : open());
  bindArchiveCameraButtons(cameras, next => { mode = next; repaint(); });
  observeRecordedSceneRemoval(svg, { repaint, close });
  return { draw(fraction) {
    try { controller?.draw(fraction, mode); }
    catch (error) {
      console.warn('Archived 3D draw failed', error);
      close(); status.textContent = '3D açılamadı. Gerçek 2D kayıt korunuyor.';
    }
  } };
}

function showRecordedScene({ host, svg, status }) {
  host.hidden = false; svg.style.display = 'none';
  status.textContent = 'Gerçek motor karelerinden 3D çizim';
}

function bindArchiveCameraButtons(cameras, changed) {
  for (const camera of cameras) camera.addEventListener('click', () => {
    changed(camera.dataset.recordedCamera);
    for (const item of cameras) item.setAttribute('aria-pressed', String(item === camera));
  });
}

function observeRecordedSceneRemoval(svg, { repaint, close }) {
  const observer = new MutationObserver(() => {
    if (svg.isConnected) return;
    observer.disconnect(); globalThis.removeEventListener('resize', repaint); close();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  globalThis.addEventListener('resize', repaint);
}
