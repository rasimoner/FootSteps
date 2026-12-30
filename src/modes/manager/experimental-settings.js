import { S, batterySaver, vibration } from '../../core/state.js';
import { save } from '../../core/save.js';
import { rememberBatterySaver, rememberVibration } from '../../core/device-settings.js';
import { render } from './app.js';
import { defineActions } from '../../ui/actions.js';
import MATCH_DURATION_DATA from '../../data/match-duration.json';
import { validMatchDurationMinutes } from '../../core/match/duration-setting.js';

export function experimentalMatchSetting() {
  const options = MATCH_DURATION_DATA.minutes.map(minutes => `<option value="${minutes}" ${S.matchDurationMinutes === minutes ? 'selected' : ''}>${minutes} dakika</option>`).join('');
  return `<section class="card settings-match" data-experimental-setting><h2>Maç</h2><div class=settings-duration><label for=match-duration>Maç süresi</label><select id=match-duration data-action="setMatchDurationMinutes">${options}</select></div><p class=muted>İki devrenin toplamı · 1× hızda. Değişiklik sonraki maçlarda geçerlidir.</p>${batterySaverSwitch()}${vibrationSwitch()}</section>`;
}

function batterySaverSwitch() {
  return `<div class=settings-duration><button type="button" data-size="sm" data-action="toggleBatterySaver" aria-pressed="${batterySaver}">Pil dostu: ${batterySaver ? 'açık' : 'kapalı'}</button><span class=muted>Saniyede 30 kare</span></div><p class=muted>Telefon daha az ısınır, pil daha uzun gider. Oyunun hızı ve tuşlar aynı kalır.</p>`;
}

function vibrationSwitch() {
  return `<div class=settings-duration><button type="button" data-size="sm" data-action="toggleVibration" aria-pressed="${vibration}">Titreşim: ${vibration ? 'açık' : 'kapalı'}</button><span class=muted>Çok hafif</span></div><p class=muted>Savunmada halka yandığında telefon kısacık titrer. Titreşimi olmayan telefonda bir şey değişmez.</p>`;
}

export function toggleBatterySaver() {
  rememberBatterySaver(!batterySaver);
  render();
}

export function toggleVibration() {
  rememberVibration(!vibration);
  render();
}

export function setMatchDurationMinutes(minutes) {
  if (!S || !validMatchDurationMinutes(minutes)) return false;
  S.matchDurationMinutes = minutes;
  save();
  render();
  return true;
}

defineActions({
  toggleBatterySaver,
  toggleVibration,
  setMatchDurationMinutes: (_data, element) => setMatchDurationMinutes(Number(element.value)) });
