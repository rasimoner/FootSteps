import { M } from '../../state.js';
import { pauseLive, resumeLive, skipToFullTime } from '../../engine/live-match.js';
import { matchStatisticsRows } from '../match-statistics.js';
import { crest } from '../../clubs/clubs.js';
import { bindPauseSettings, pauseSettingsMarkup } from './scene-pause-settings.js';
import './scene-pause.css';

const canPause = () => M && !M.finished && M.reason !== 'half' && !M.requiredSubstitution;

function displayValue(value) {
  const text = String(value);
  return text.endsWith('%') ? `%${text.slice(0,-1)}` : text;
}

function comparisonShare(values) {
  const [home, away] = values.map(value => Number(String(value).replace(/%$/, '')));
  const total = home + away;
  return Number.isFinite(total) && total > 0 ? home / total * 100 : null;
}

function statistic([label, home, away]) {
  const share = comparisonShare([home, away]);
  return `<div class="sim-pause-stat" data-pause-stat>
    <div class="sim-pause-stat-label"><b data-home-value>${displayValue(home)}</b><span>${label}</span><b data-away-value>${displayValue(away)}</b></div>
    <div class="sim-pause-stat-bar${share === null ? ' empty' : ''}" aria-hidden="true" style="--home-share:${share ?? 50}%"><i></i><i></i></div>
  </div>`;
}

function paintStatistics(list) {
  const [shots, onTarget, possession, ...rest] = matchStatisticsRows();
  list.innerHTML = [possession, shots, onTarget, ...rest].map(statistic).join('');
  list.scrollTop = 0;
}

function addPauseDialog(surface) {
  const dialog = document.createElement('dialog');
  dialog.className = 'sim-pause-menu';
  dialog.dataset.scenePauseMenu = '';
  dialog.setAttribute('aria-label', 'Maç duraklatıldı');
  dialog.innerHTML = `<div class="sim-pause-copy">
      <div class="sim-pause-status"><time></time></div>
      <div class="sim-pause-scoreboard">
        <div class="sim-pause-team" data-pause-home><span></span><span></span></div>
        <strong class="sim-pause-score"></strong>
        <div class="sim-pause-team" data-pause-away><span></span><span></span></div>
      </div>
      <section class="sim-pause-stats" aria-label="Maç istatistikleri" tabindex="0"></section>
      <div class="sim-pause-stats-footer">
        <button type="button" data-size="sm" data-pause-stats>Tüm istatistikler <span aria-hidden="true">›</span></button>
      </div>
    </div>
    <div class="sim-pause-options" data-pause-main>
      <h2 tabindex="-1" autofocus>Maç duraklatıldı</h2>
      <button type="button" data-size="md" data-pause-resume>▶︎ &nbsp; Maça dön</button>
      <button type="button" data-size="sm" data-pause-replay>Son pozisyonu izle</button>
      <button type="button" data-size="sm" data-pause-tactics>Taktik ve kadro</button>
      <button type="button" data-size="sm" data-pause-settings>Ayarlar</button>
      <button type="button" data-size="sm" data-pause-look>Sahaya bak</button>
      <button type="button" data-size="sm" data-pause-skip>⏩ Maçı sonuna geç</button>
    </div>
    ${pauseSettingsMarkup()}`;
  surface.append(dialog);
  return dialog;
}

function paintTeam(container, name) {
  container.firstElementChild.innerHTML = crest(name, 34);
  container.lastElementChild.textContent = name;
}

function paintSummary(dialog, surface) {
  paintTeam(dialog.querySelector('[data-pause-home]'), M.home);
  paintTeam(dialog.querySelector('[data-pause-away]'), M.away);
  dialog.querySelector('.sim-pause-score').textContent = surface.querySelector('[data-scene-score]').textContent;
  dialog.querySelector('time').textContent = surface.querySelector('[data-scene-clock]').textContent;
  paintStatistics(dialog.querySelector('.sim-pause-stats'));
  dialog.querySelector('[data-pause-replay]').disabled = surface.querySelector('[data-scene-replay]').disabled;
}

function pauseLabel() {
  if (!M.pause) return 'Duraklat';
  return M.reason === 'kickoff' ? 'Maçı başlat' : 'Devam et';
}

export function createScenePause(surface, actions) {
  const dialog = addPauseDialog(surface);
  const pauseButton = surface.querySelector('[data-scene-pause]');
  const settings = bindPauseSettings(dialog, surface, () => show(true));

  function close() { if (dialog.open) dialog.close(); }
  function show(keepSettings = false) {
    if (!surface.isConnected || dialog.open) return;
    paintSummary(dialog, surface);
    settings.open(keepSettings);
    dialog.showModal();
    settings.open(keepSettings);
  }
  function openPanel(tab) { close(); actions.panel(tab); }
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.querySelector('[data-pause-resume]').addEventListener('click', () => { close(); resumeLive(); });
  dialog.querySelector('[data-pause-replay]').addEventListener('click', () => { close(); actions.replay(); });
  dialog.querySelector('[data-pause-look]').addEventListener('click', close);
  dialog.querySelector('[data-pause-skip]').addEventListener('click', () => { close(); skipToFullTime(); });
  dialog.querySelector('[data-pause-tactics]').addEventListener('click', () => openPanel('tactics'));
  dialog.querySelector('[data-pause-stats]').addEventListener('click', () => openPanel('stats'));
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
  function reopen() { if (M.pause && canPause()) show(); }
  return { toggle, paint, close, reopen, get open() { return dialog.open; } };
}
