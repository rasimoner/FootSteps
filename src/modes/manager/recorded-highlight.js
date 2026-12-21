import MATCH_SIM_DATA from '../../data/match-sim.json';
import STAR_RECORDING_DATA from '../../data/star-recording.json';
import { incompleteLegacyStar } from '../../core/match/star-recording-format.js';
import { paintColors } from '../../core/paint-colors.generated.js';
import { escapeHTML } from '../../core/engine/match-support.js';
import { $ } from './app.js';
import SIM_VIEW_DATA from '../../data/match-sim-view.json';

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

function hasScene(recording) { return !!recording.scene?.match; }

function sceneControls(recording) {
  if (!hasScene(recording)) return '';
  return `<div class="hl-replay-cameras" role="group" aria-label="Tekrar kamerası">
    <button data-recorded-camera="broadcast" data-size="sm" aria-pressed="true" disabled>Yayın</button>
    <button data-recorded-camera="player" data-size="sm" aria-pressed="false" disabled>Oyuncu arkası</button>
    <button data-recorded-camera="goal" data-size="sm" aria-pressed="false" disabled>Kale arkası</button></div>`;
}

function replayPitch(recording) {
  return `<div data-recorded-scene-host ${hasScene(recording) ? '' : 'hidden'}><canvas data-recorded-canvas aria-label="Kaydedilmiş motor kareleriyle 3D tekrar"></canvas></div>
    <svg data-recorded-pitch viewBox="0 0 ${pitch.length} ${pitch.width}" role="img" aria-label="Gerçek kaydedilmiş oyuncu ve top konumları" ${hasScene(recording) ? 'hidden' : ''}>${recordedPitchMarkup(recording,0)}</svg>
    <div class="hl-replay-loading" data-recorded-loading role="status" ${hasScene(recording) ? '' : 'hidden'}>Tekrar hazırlanıyor…</div>`;
}

function replayFooter(recording) {
  return `<footer class="hl-replay-footer"><p data-recorded-scene-status role="status">${hasScene(recording) ? 'Gerçek motor kaydı' : 'Gerçek 2D konum kaydı'}</p>
    <div class="hl-replay-progress"><span data-recorded-time></span><input data-recorded-seek type="range" min="0" max="${recording.frames.length-1}" value="0" step=".01" aria-label="Tekrarı ileri geri sar" ${hasScene(recording) ? 'disabled' : ''}></div>
    <div class="hl-replay-actions"><button data-recorded-play data-size="md" ${hasScene(recording) ? 'disabled' : ''}>▶ Oynat</button>
      <button data-recorded-reset data-size="md" class="secondary">Başa al</button>
      <button data-recorded-speed data-size="sm" class="secondary" aria-label="Oynatma hızı">0,35×</button>
      ${hasScene(recording) ? '<button data-recorded-3d data-size="sm" class="secondary">2D görünüm</button>' : ''}</div>
    </footer>`;
}

export function showRecordedHighlight(highlight, labels) {
  const recording = highlight.recording;
  $('#app').innerHTML = `<section class="hl-recording-controls" data-archive-view="${hasScene(recording) ? '3d' : '2d'}" aria-label="Kaydedilmiş maç tekrarı">
    ${replayPitch(recording)}
    <header class="hl-replay-header"><div class="hl-replay-title"><small>YILDIZ TEKRARI</small>
    <h1>${escapeHTML(labels.move)} · ${escapeHTML(highlight.playerName)}</h1>
    <p>${escapeHTML(labels.line)}</p>${incompleteLegacyStar(recording) ? '<p>İlk dokunuş; tamamlanma doğrulanmadı.</p>' : ''}</div>
    <button data-recorded-close data-action="showHighlights" data-size="md" aria-label="Arşive dön">Geri</button>
    ${sceneControls(recording)}</header>${replayFooter(recording)}</section>`;
  const root = document.querySelector('[data-archive-view]');
  if (root) bindRecordedReplay(root, recording);
}

function bindRecordedReplay(root, recording) {
  const controls = recordedControls(root), playback = { index: 0, timer: null, lastTime: null, lastFrame: -1, speed: SIM_VIEW_DATA.replay.speed };
  const scene = bindRecordedScene(root, recording, {
    ready: () => { enablePlayback(controls); draw(playback.index); startPlayback(); },
    fallback: () => { enablePlayback(controls); draw(playback.index); },
    repaint: () => draw(playback.index),
  });
  function draw(value) { paintRecordedFrame({ root, controls, playback, scene }, recording, value); }
  function stop() {
    if (playback.timer != null) cancelAnimationFrame(playback.timer);
    playback.lastTime = null; playback.timer = null; controls.play.textContent = '▶ Oynat';
  }
  function startPlayback() {
    if (playback.timer != null || controls.play.disabled) return;
    if (playback.index >= recording.frames.length - 1) draw(0);
    controls.play.textContent = 'Duraklat'; playback.timer = requestAnimationFrame(animate);
  }
  function animate(now) {
    if (!root.isConnected || playback.index >= recording.frames.length - 1) { stop(); return; }
    const delta = playback.lastTime == null ? 0 : (now - playback.lastTime) * playback.speed / (ticksToSeconds * 1000);
    playback.lastTime = now; draw(Math.min(recording.frames.length - 1, playback.index + delta));
    playback.timer = requestAnimationFrame(animate);
  }
  bindReplayButtons(controls, { playback, draw, stop, startPlayback });
  observeReplayRemoval(root, { close: () => { stop(); scene?.close(); }, repaint: () => draw(playback.index) });
  draw(0);
  scene?.open();
}

function recordedControls(root) {
  return {
    seek: root.querySelector('[data-recorded-seek]'), play: root.querySelector('[data-recorded-play]'),
    reset: root.querySelector('[data-recorded-reset]'), speed: root.querySelector('[data-recorded-speed]'),
    status: root.querySelector('[data-recorded-time]'), pitch: root.querySelector('[data-recorded-pitch]'),
  };
}

function enablePlayback(controls) { controls.seek.disabled = false; controls.play.disabled = false; }

function paintRecordedFrame({ root, controls, playback, scene }, recording, value) {
  playback.index = value; controls.seek.value = String(value);
  controls.seek.style.setProperty('--replay-progress', `${value / (recording.frames.length - 1) * 100}%`);
  scene?.draw(value / (recording.frames.length - 1));
  const frameIndex = Math.floor(value);
  if (frameIndex === playback.lastFrame && root.dataset.archiveView === '3d') return;
  playback.lastFrame = frameIndex;
  if (root.dataset.archiveView === '2d') controls.pitch.innerHTML = recordedPitchMarkup(recording, frameIndex);
  const elapsed = (recording.frames[frameIndex][0] - recording.frames[0][0]) * ticksToSeconds;
  const duration = (recording.frames.at(-1)[0] - recording.frames[0][0]) * ticksToSeconds;
  controls.status.textContent = `${elapsed.toFixed(1)} / ${duration.toFixed(1)} sn`;
}

function bindReplayButtons(controls, { playback, draw, stop, startPlayback }) {
  controls.play.addEventListener('click', () => playback.timer == null ? startPlayback() : stop());
  controls.seek.addEventListener('input', () => { stop(); draw(Number(controls.seek.value)); });
  controls.reset.addEventListener('click', () => { stop(); draw(0); });
  controls.speed.addEventListener('click', () => {
    playback.speed = playback.speed === 1 ? SIM_VIEW_DATA.replay.speed : 1;
    controls.speed.textContent = playback.speed === 1 ? '1×' : '0,35×';
  });
}

function bindRecordedScene(root, recording, callbacks) {
  const button = root.querySelector('[data-recorded-3d]');
  if (!button) return null;
  const ui = sceneElements(root), state = { controller: null, abort: null, mode: 'broadcast' };
  function close() { releaseRecordedScene(state); showArchiveView(root, ui, false); }
  function fallback(message) {
    close(); ui.status.textContent = message; callbacks.fallback();
  }
  async function open() {
    const signal = new AbortController(); state.abort = signal;
    showArchiveView(root, ui, true); ui.status.textContent = 'Gerçek motor kaydı';
    try {
      const module = await import('../../core/presentation/sim/archive-star-scene.js');
      const opened = await module.openRecordedStarScene(ui.canvas, recording, signal.signal);
      if (signal.signal.aborted || !root.isConnected) { opened.dispose(); return; }
      state.controller = opened; ui.loading.hidden = true; setCameraAvailability(ui, true);
      callbacks.ready();
    } catch (error) {
      if (signal.signal.aborted) return;
      console.warn('Archived 3D replay unavailable', error);
      fallback('3D açılamadı · gerçek 2D konum kaydı');
    }
  }
  button.addEventListener('click', () => state.abort ? fallback('Gerçek 2D konum kaydı') : open());
  bindArchiveCameraButtons(ui.cameras, mode => { state.mode = mode; callbacks.repaint(); });
  return { open, close, draw(fraction) {
    try { state.controller?.draw(fraction, state.mode); }
    catch (error) { console.warn('Archived 3D draw failed', error); fallback('3D açılamadı · gerçek 2D konum kaydı'); }
  } };
}

function sceneElements(root) {
  return { button: root.querySelector('[data-recorded-3d]'), host: root.querySelector('[data-recorded-scene-host]'),
    canvas: root.querySelector('[data-recorded-canvas]'), pitch: root.querySelector('[data-recorded-pitch]'),
    loading: root.querySelector('[data-recorded-loading]'), status: root.querySelector('[data-recorded-scene-status]'),
    cameras: [...root.querySelectorAll('[data-recorded-camera]')] };
}

function releaseRecordedScene(state) {
  state.abort?.abort(); state.abort = null;
  state.controller?.dispose(); state.controller = null;
}

function setCameraAvailability(ui, enabled) { for (const button of ui.cameras) button.disabled = !enabled; }

function showArchiveView(root, ui, is3d) {
  root.dataset.archiveView = is3d ? '3d' : '2d';
  ui.host.hidden = !is3d; ui.pitch.toggleAttribute('hidden', is3d); ui.loading.hidden = !is3d;
  ui.button.textContent = is3d ? '2D görünüm' : '3D tekrar';
  setCameraAvailability(ui, false);
}

function bindArchiveCameraButtons(cameras, changed) {
  for (const camera of cameras) camera.addEventListener('click', () => {
    changed(camera.dataset.recordedCamera);
    for (const item of cameras) item.setAttribute('aria-pressed', String(item === camera));
  });
}

function observeReplayRemoval(root, { close, repaint }) {
  document.documentElement.classList.add('hl-replay-lock');
  const observer = new MutationObserver(() => {
    if (root.isConnected) return;
    observer.disconnect(); globalThis.removeEventListener('resize', repaint); document.documentElement.classList.remove('hl-replay-lock'); close();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  globalThis.addEventListener('resize', repaint);
}
