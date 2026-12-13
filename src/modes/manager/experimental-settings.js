import { M, S } from '../../core/state.js';
import { save } from '../../core/save.js';
import { render } from './app.js';
import { defineActions } from '../../ui/actions.js';
import MATCH_DURATION_DATA from '../../data/match-duration.json';
import { validMatchDurationMinutes } from '../../core/match/duration-setting.js';

export function experimentalMatchSetting() {
  const legacy = M && !M.finished && !M.experimental;
  const options = MATCH_DURATION_DATA.minutes.map(minutes => `<option value="${minutes}" ${S.matchDurationMinutes === minutes ? 'selected' : ''}>${minutes} dakika</option>`).join('');
  return `<section class=card data-experimental-setting><h2>Deneysel maç motoru · 2D / 3D</h2><p class=muted>${legacy ? 'Kayıtlı maç başladığı motorla tamamlanır.' : 'Yeni maçlar bu motorla başlar. 3D sahada Menajer ve Oyuncu arasında geçiş yapabilirsin.'}</p><label for=match-duration>Maç süresi</label><select id=match-duration data-action="setMatchDurationMinutes">${options}</select><p class=muted>İki devrenin toplamı, normal 1× izleme içindir. 0,5× süreyi uzatır; 2× kısaltır. Duraklatma, devre arası ve taktik ekranında bekleme dahil değildir. Seçim sonraki maçlarda geçerlidir. Devam eden maçın süresi korunur.</p></section>`;
}

export function setExperimentalMatchEngine(enabled) {
  if (!S || (M && !M.finished)) return false;
  S.experimentalMatchEngine = !!enabled;
  save();
  render();
  return true;
}

export function setMatchDurationMinutes(minutes) {
  if (!S || !validMatchDurationMinutes(minutes)) return false;
  S.matchDurationMinutes = minutes;
  save();
  render();
  return true;
}

defineActions({
  setMatchDurationMinutes: (_data, element) => setMatchDurationMinutes(Number(element.value)) });
