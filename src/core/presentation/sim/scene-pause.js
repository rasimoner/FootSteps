import { M } from '../../state.js';
import { pauseLive, resumeLive } from '../../engine/live-match.js';
import './scene-pause.css';

const canPause = () => M && !M.finished && M.reason !== 'half' && !M.requiredSubstitution;

function addPauseDialog(surface) {
  const dialog = document.createElement('dialog');
  dialog.className = 'sim-pause-menu';
  dialog.dataset.scenePauseMenu = '';
  dialog.setAttribute('aria-label', 'Maç duraklatıldı');
  dialog.innerHTML = `<div class="sim-pause-copy">
      <span class="sim-pause-status">MAÇ GÜNÜ · CANLI</span>
      <strong class="sim-pause-score"></strong><time></time>
    </div>
    <div class="sim-pause-options">
      <h2>Maç duraklatıldı</h2>
      <button type="button" data-pause-resume autofocus>▶ &nbsp; Maça dön</button>
      <button type="button" data-pause-replay>Son pozisyonu izle</button>
      <button type="button" data-pause-look>Sahaya bak <small>Oyun duraklatılmış kalır</small></button>
    </div>`;
  surface.append(dialog);
  return dialog;
}

function pauseLabel() {
  if (!M.pause) return 'Duraklat';
  return M.reason === 'kickoff' ? 'Maçı başlat' : 'Devam et';
}

export function createScenePause(surface, actions) {
  const dialog = addPauseDialog(surface);
  const pauseButton = surface.querySelector('[data-scene-pause]');

  function close() { if (dialog.open) dialog.close(); }
  function show() {
    if (!surface.isConnected || dialog.open) return;
    const read = selector => surface.querySelector(selector).textContent;
    dialog.querySelector('.sim-pause-score').textContent = [
      read('[data-scene-home]'), read('[data-scene-score]'), read('[data-scene-away]'),
    ].join('  ');
    dialog.querySelector('time').textContent = read('[data-scene-clock]');
    dialog.querySelector('[data-pause-replay]').disabled = surface.querySelector('[data-scene-replay]').disabled;
    dialog.showModal();
  }
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.querySelector('[data-pause-resume]').addEventListener('click', () => { close(); resumeLive(); });
  dialog.querySelector('[data-pause-replay]').addEventListener('click', () => { close(); actions.replay(); });
  dialog.querySelector('[data-pause-look]').addEventListener('click', close);
  function paint() {
    pauseButton.disabled = !canPause();
    pauseButton.textContent = pauseLabel();
    if (!M.pause || pauseButton.disabled) close();
  }
  function toggle() {
    if (!actions.enabled() || !canPause()) return;
    if (M.pause) { close(); resumeLive(); return; }
    actions.clear();
    pauseLive();
    if (M.pause) show();
  }
  return { toggle, paint, close, get open() { return dialog.open; } };
}
