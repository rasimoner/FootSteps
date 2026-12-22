import { S } from '../../core/state.js';
import { save } from '../../core/save.js';
import { render } from './app.js';
import { defineActions } from '../../ui/actions.js';
import MATCH_DURATION_DATA from '../../data/match-duration.json';
import { validMatchDurationMinutes } from '../../core/match/duration-setting.js';

export function experimentalMatchSetting() {
  const options = MATCH_DURATION_DATA.minutes.map(minutes => `<option value="${minutes}" ${S.matchDurationMinutes === minutes ? 'selected' : ''}>${minutes} dakika</option>`).join('');
  return `<section class="card settings-match" data-experimental-setting><h2>Maç</h2><div class=settings-duration><label for=match-duration>Maç süresi</label><select id=match-duration data-action="setMatchDurationMinutes">${options}</select></div><p class=muted>İki devrenin toplamı · 1× hızda. Değişiklik sonraki maçlarda geçerlidir.</p></section>`;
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
