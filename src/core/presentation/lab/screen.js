import MATCH_DURATION_DATA from '../../../data/match-duration.json';
import { mapCareerSimulationTactics } from '../../match/career-input.js';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { labTacticOptions } from './scenario.js';

export function createLaboratoryView(root, mode = 'reference') {
  root.innerHTML = laboratoryMarkup(mode);
  populateLabSelects(root);
  return { root, field: root.querySelector('#lab-field'), metrics: root.querySelector('#lab-metrics'), error: root.querySelector('#lab-error'), stats: root.querySelector('#lab-stats'), events: root.querySelector('#lab-events') };
}

function laboratoryMarkup(mode) {
  const career = mode === 'career';
  const careerOnly = career ? '' : 'hidden';
  return `<header class="lab-header"><div><p class="eyebrow"><span class="live-dot"></span> FOOTSTEPS / R&D</p><h1>Maç laboratuvarı<span>04 / 04</span></h1></div><span class="phase-badge">${career ? 'GÜNCEL KARİYER' : 'REFERANS'}</span></header>
    <section class="lab-intro"><p>Bir top, yirmi iki karar.</p><span>Bir takım arkadaşına dokun, pası dene. Top sahibine iki kez dokun: hemen şut. Oyuncuya uzun bas: topu alınca sürsün. Boş sahaya dokunarak topu yerleştir.</span></section>
    <p class="settings-note" id="lab-profile">${career ? 'Güncel V2 · sentetik kadrolar · gerçek maç kuralları · kondisyon açık' : 'Tarihî test koşulu · kondisyon kapalı'}</p><section id="lab-metrics" class="metrics" aria-label="Takım ölçümleri"></section>
    <section class="field-card" aria-label="Deney sahası"><div class="field-toolbar"><span><i class="status-dot"></i><b id="lab-status">ÇALIŞIYOR</b></span><output id="lab-clock" data-tick="0">00:00.0</output><strong id="lab-score" aria-label="Maç skoru">Sarı 0 – 0 Mavi</strong></div>
      <div id="lab-stats" class="live-stats" aria-label="Canlı pas istatistikleri"></div><svg id="lab-field" viewBox="-4 -6 76 117" role="img" tabindex="0" aria-label="Oyuncuya dokunarak pas ver; boş sahaya dokunarak hakem müdahalesiyle topu yerleştir. Ok tuşları topu taşır."></svg>
      <div class="field-caption"><span><span id="lab-directions">↑ Sarı hücum yönü · Mavi ↓</span></span><span id="ball-source">Motor oynuyor</span></div>
    </section>
    <section class="transport" aria-label="Simülasyon kontrolü"><button class="play-button" data-command="play" aria-label="Simülasyonu durdur">Ⅱ <span>Duraklat</span></button><div class="speed-options" aria-label="Hız">${MATCH_SIM_DATA.lab.speeds.map(speed => `<button data-command="speed" data-speed="${speed}" aria-pressed="${speed === 1}">${String(speed).replace('.', ',')}×</button>`).join('')}</div><label class="auto-switch"><input id="lab-auto" type="checkbox" checked> Otomatik</label></section>
    <div class="passing-controls"><label><input id="lab-lob" type="checkbox"> Elle havadan pas</label><button data-size="sm" data-command="finish">90 dakikayı tamamla</button><output id="lab-benchmark"></output></div><div class="possession"><span>HAKEM / TAKIM</span>${MATCH_SIM_DATA.lab.teams.map(team => `<button data-command="owner" data-team="${career ? (team.id === 'home' ? 'user' : 'opponent') : team.id}" class="team-${team.id}" aria-pressed="${team.id === 'home'}"><i></i>${team.label}</button>`).join('')}</div>
    <details class="lab-settings" open><summary>Deney ayarları <span>${career ? 'Takımlar bağımsız' : 'Her iki takıma uygulanır'}</span></summary><div class="settings-grid">
      <label ${careerOnly}>Taktik takımı<select id="lab-tactic-team"><option value="user">Sarı</option><option value="opponent">Mavi</option></select></label><label ${careerOnly}>Gerçek maç süresi<select id="lab-duration">${MATCH_DURATION_DATA.minutes.map(minutes => `<option value="${minutes}" ${minutes === MATCH_DURATION_DATA.defaultMinutes ? 'selected' : ''}>${minutes} dk</option>`).join('')}</select></label>
      <label>Pres yoğunluğu<select data-tactic="press" id="lab-press"></select></label><label>Savunma hattı<select data-tactic="line" id="lab-line"></select></label>
      <label>Mentalite<select data-tactic="mentality" id="lab-mentality"></select></label><label>Tempo<select data-tactic="tempo" id="lab-tempo"></select></label><label>Pas stili<select data-tactic="passingStyle" id="lab-passing-style"></select></label><label ${careerOnly}>Hücum yaklaşımı<select data-tactic="approach" id="lab-approach"></select></label><label ${careerOnly}>Genişlik<select data-tactic="width" id="lab-width"></select></label><label>Sarı diziliş<select id="lab-formation"></select></label><label>Mavi diziliş<select id="lab-away-formation"></select></label>
      <form id="lab-seed-form"><label>Tohum<input id="lab-seed" type="number" min="0" step="1" value="${MATCH_SIM_DATA.lab.defaultSeed}" inputmode="numeric" required></label><button type="submit" aria-label="Tohumla deneyi yeniden başlat">Yeniden kur ↻</button></form>
    </div><p class="settings-note">${career ? 'Taktikler canlı değişir. Diziliş, süre ve tohum deneyi yeniden kurar. İki takım için ayrı ayar seçilebilir.' : 'Pres ve hat canlı değişir. Diziliş ve tohum deneyi yeniden kurar.'}</p></details>
    <section class="layer-panel" aria-label="Görünür katmanlar">${[['roles','Roller',true],['shape','Hatlar ve blok',true],['velocity','Hız okları',false],['anchors','Çapalar',false],['passes','Pas seçenekleri',true],['flight','Topun yolu',true],['decisions','Pas / sür / koru',true],['duels','Mücadele ve temas',true],['shooting','Şut / açı / kaleci erişimi',true],['shotMap','Şut haritası · yeşil gol / mavi kurtarış / turuncu blok / gri dışarı · boyut xG',true]].map(([key, label, checked]) => `<label><input type="checkbox" data-layer="${key}" ${checked ? 'checked' : ''}>${label}</label>`).join('')}</section>
    <section class="event-panel"><h2>Son 10 olay</h2><ol id="lab-events" aria-live="off"></ol></section><p class="role-key"><b>B</b> Basan ${career ? '<b>PÇ</b> Pres çizgisi ' : ''}<b>Ö</b> Örten <b>M</b> Markaj <b>H</b> Hat <b>D</b> Destek <b>K</b> Koşu <b>KL</b> Kaleci <b>DT</b> Dönen top</p>
    <p id="lab-error" class="lab-error" role="alert" hidden></p><footer class="lab-footer"><span>0,1 sn sabit adım · Konumdan doğan hareket</span><p>Topu motor oynar. Yeşil çizgi güvenli, kırmızı kesilebilir; kalın açık çizgi seçilen pastır. Kesikli seçenek havadan gider. Sürmede top serbest kalır; müdahale ve faul temastan doğar. Şut gerçek uçuşla gider; kaleci yetişirse tutar veya çeler. Gol sonrası santra, 45’te yön değişimi, 90’da bitiş. ${career ? 'Duran toplar ve kondisyon güncel kariyer motorundan gelir.' : 'Tarihî referans yeniden başlatmaları kullanılır.'} Kariyer kaydına erişmez.</p></footer>`;
}

function populateLabSelects(root) {
  const tactics = labTacticOptions();
  fillSelect(root, '#lab-press', { values: tactics.press, selected: MATCH_SIM_DATA.lab.defaultPress });
  fillSelect(root, '#lab-line', { values: tactics.line, selected: MATCH_SIM_DATA.lab.defaultLine });
  fillSelect(root, '#lab-mentality', { values: tactics.mentality, selected: MATCH_SIM_DATA.shooting.defaultMentality });
  fillSelect(root, '#lab-tempo', { values: tactics.tempo, selected: MATCH_SIM_DATA.ownerDecision.defaultTempo });
  fillSelect(root, '#lab-passing-style', { values: tactics.passingStyle, selected: MATCH_SIM_DATA.passing.defaultStyle });
  const defaults = mapCareerSimulationTactics();
  fillSelect(root, '#lab-approach', { values: tactics.approach, selected: defaults.approach });
  fillSelect(root, '#lab-width', { values: tactics.width, selected: defaults.width });
  for (const id of ['#lab-formation', '#lab-away-formation']) fillSelect(root, id, { values: Object.keys(MATCH_SIM_DATA.formations), selected: MATCH_SIM_DATA.lab.defaultFormation });
}

function fillSelect(root, selector, options) {
  root.querySelector(selector).innerHTML = options.values.map(value => `<option ${value === options.selected ? 'selected' : ''}>${value}</option>`).join('');
}

export function showLabTeamTactics(view, snapshot) {
  const teamId = view.root.querySelector('#lab-tactic-team').value;
  const team = snapshot.simulation.teams.find(candidate => candidate.id === teamId);
  if (!team) return;
  for (const select of view.root.querySelectorAll('[data-tactic]')) select.value = team.tactics[select.dataset.tactic];
}

export function showLaboratoryControls(view, snapshot) {
  const { root } = view;
  updatePlayButton(root.querySelector('[data-command="play"]'), snapshot.running);
  root.querySelector('#lab-status').textContent = snapshot.simulation.match.phase === 'ended' ? 'MAÇ BİTTİ' : snapshot.running ? 'ÇALIŞIYOR' : 'DURAKLATILDI';
  showLaboratoryScore(root, snapshot.simulation);
  root.querySelector('#lab-auto').checked = snapshot.automatic;
  root.querySelector('#ball-source').textContent = snapshot.simulation.ownerDecision.forcedPlayerId ? `${snapshot.simulation.ownerDecision.forcedPlayerId} · sürmeye zorlandı` : snapshot.automatic ? 'Motor oynuyor' : 'Elle deneme / hakem';
  for (const button of root.querySelectorAll('[data-speed]')) button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === snapshot.speed));
  for (const button of root.querySelectorAll('[data-team]')) button.setAttribute('aria-pressed', String(button.dataset.team === snapshot.simulation.ball.teamId));
  root.querySelector('#lab-benchmark').textContent = snapshot.lastRunSeconds === undefined ? '' : `90 dk · ${snapshot.lastRunSeconds.toFixed(2)} sn`;
  const clock = root.querySelector('#lab-clock');
  clock.textContent = formatLabClock(snapshot.simulation.matchTime);
  clock.dataset.tick = String(snapshot.simulation.tick);
  clock.dataset.matchSeconds = String(snapshot.simulation.matchTime);
}

// Preserve the pressed label between animation frames; replacing its node can swallow a click.
function updatePlayButton(button, running) {
  const label = running ? 'Simülasyonu durdur' : 'Simülasyonu başlat';
  if (button.getAttribute('aria-label') === label) return;
  button.innerHTML = running ? 'Ⅱ <span>Duraklat</span>' : '▶ <span>Devam et</span>';
  button.setAttribute('aria-label', label);
}

function formatLabClock(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = (seconds % 60).toFixed(1).padStart(4, '0');
  return `${String(minutes).padStart(2, '0')}:${remainder}`;
}

function showLaboratoryScore(root, simulation) {
  const score = simulation.match.score;
  const [homeTeam, awayTeam] = simulation.teams;
  root.querySelector('#lab-score').textContent = `Sarı ${score[homeTeam.id]} – ${score[awayTeam.id]} Mavi`;
  const home = simulation.teams[0].direction > 0 ? '↑' : '↓';
  const away = simulation.teams[1].direction > 0 ? '↑' : '↓';
  root.querySelector('#lab-directions').textContent = `${simulation.match.half}. devre · Sarı ${home} · Mavi ${away}`;
}
