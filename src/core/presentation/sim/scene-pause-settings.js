const cameras = [['auto', 'Otomatik'], ['tv', 'Yayın'], ['close', 'Yakın'], ['stand', 'Tribün']];
const speeds = [[0.5, '0,5×'], [1, '1×'], [2, '2×']];

function choices(type, options) {
  return options.map(([key, label]) =>
    `<button type="button" data-size="sm" data-pause-${type}="${key}" aria-pressed="false">${label}</button>`).join('');
}

export function pauseSettingsMarkup() {
  return `<div class="sim-pause-options sim-pause-settings" data-pause-settings-page hidden>
    <h2 tabindex="-1">Maç ayarları</h2>
    <span>Kamera</span><div class="sim-pause-choices" role="group" aria-label="Kamera">${choices('camera', cameras)}</div>
    <span>Maç hızı</span><div class="sim-pause-choices" role="group" aria-label="Maç hızı">${choices('speed', speeds)}</div>
    <button type="button" data-size="sm" data-pause-audio aria-pressed="false">Ses kapalı</button>
    <button type="button" data-size="sm" data-pause-back>Geri</button>
  </div>`;
}

function matchingControl(surface, button) {
  if (button.hasAttribute('data-pause-audio')) return surface.querySelector('[data-scene-audio]');
  if (button.dataset.pauseCamera) return surface.querySelector(`[data-scene-camera="${button.dataset.pauseCamera}"]`);
  return surface.querySelector(`[data-scene-speed="${button.dataset.pauseSpeed}"]`);
}

function synchronizeSettings(panel, surface) {
  for (const button of panel.querySelectorAll('[aria-pressed]')) {
    const source = matchingControl(surface, button);
    button.setAttribute('aria-pressed', source.getAttribute('aria-pressed'));
    if (button.hasAttribute('data-pause-audio')) button.textContent = source.textContent;
  }
}

export function bindPauseSettings(dialog, surface, reopen) {
  const main = dialog.querySelector('[data-pause-main]');
  const panel = dialog.querySelector('[data-pause-settings-page]');
  function open(visible) {
    main.hidden = visible;
    panel.hidden = !visible;
    if (visible) synchronizeSettings(panel, surface);
    if (dialog.open) (visible ? panel : main).querySelector('h2').focus({ preventScroll: true });
  }
  dialog.querySelector('[data-pause-settings]').addEventListener('click', () => open(true));
  panel.querySelector('[data-pause-back]').addEventListener('click', () => open(false));
  panel.addEventListener('click', event => {
    const button = event.target.closest('[aria-pressed]');
    if (!button) return;
    matchingControl(surface, button).click();
    if (!dialog.open) reopen();
    synchronizeSettings(panel, surface);
  });
  return { open };
}
