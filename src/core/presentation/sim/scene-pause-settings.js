import { batterySaver } from '../../state.js';
import { rememberBatterySaver } from '../../device-settings.js';

const cameras = [['auto', 'Otomatik'], ['tv', 'Yayın'], ['close', 'Yakın'], ['stand', 'Tribün']];
const speeds = [[0.5, '0,5×'], [1, '1×'], [2, '2×']];

// These press the field's own buttons.
const FIELD_CONTROLS = '[aria-pressed]:not([data-pause-battery])';

function choices(type, options) {
  return options.map(([key, label]) =>
    `<button type="button" data-size="sm" data-pause-${type}="${key}" aria-pressed="false">${label}</button>`).join('');
}

export function pauseSettingsMarkup() {
  return `<div class="sim-pause-options sim-pause-settings" data-pause-settings-page hidden>
    <h2 tabindex="-1">Maç ayarları</h2>
    <span>Kamera</span><div class="sim-pause-choices" role="group" aria-label="Kamera">${choices('camera', cameras)}</div>
    <span>Maç hızı</span><div class="sim-pause-choices" role="group" aria-label="Maç hızı">${choices('speed', speeds)}</div>
    <div class="sim-pause-choices"><button type="button" data-size="sm" data-pause-audio aria-pressed="false">Ses kapalı</button><button type="button" data-size="sm" data-pause-battery>Pil dostu</button></div>
    <button type="button" data-size="sm" data-pause-back>Geri</button>
  </div>`;
}

function matchingControl(surface, button) {
  if (button.hasAttribute('data-pause-audio')) return surface.querySelector('[data-scene-audio]');
  if (button.dataset.pauseCamera) return surface.querySelector(`[data-scene-camera="${button.dataset.pauseCamera}"]`);
  return surface.querySelector(`[data-scene-speed="${button.dataset.pauseSpeed}"]`);
}

function synchronizeSettings(panel, surface) {
  for (const button of panel.querySelectorAll(FIELD_CONTROLS)) {
    const source = matchingControl(surface, button);
    button.setAttribute('aria-pressed', source.getAttribute('aria-pressed'));
    if (button.hasAttribute('data-pause-audio')) button.textContent = source.textContent;
  }
}

// 30 pictures a second instead of 60, for this phone. The field has no such button, so it is this panel's own.
function bindBatterySaver(button) {
  const paint = () => {
    button.setAttribute('aria-pressed', String(batterySaver));
    button.textContent = `Pil dostu: ${batterySaver ? 'açık' : 'kapalı'}`;
  };
  button.addEventListener('click', () => { rememberBatterySaver(!batterySaver); paint(); });
  return paint;
}

export function bindPauseSettings(dialog, surface, reopen) {
  const main = dialog.querySelector('[data-pause-main]');
  const panel = dialog.querySelector('[data-pause-settings-page]'), paintBatterySaver = bindBatterySaver(panel.querySelector('[data-pause-battery]'));
  function open(visible) {
    main.hidden = visible;
    panel.hidden = !visible;
    if (visible) { synchronizeSettings(panel, surface); paintBatterySaver(); }
    if (dialog.open) (visible ? panel : main).querySelector('h2').focus({ preventScroll: true });
  }
  dialog.querySelector('[data-pause-settings]').addEventListener('click', () => open(true));
  panel.querySelector('[data-pause-back]').addEventListener('click', () => open(false));
  panel.addEventListener('click', event => {
    const button = event.target.closest(FIELD_CONTROLS);
    if (!button) return;
    matchingControl(surface, button).click();
    if (!dialog.open) reopen();
    synchronizeSettings(panel, surface);
  });
  return { open };
}
