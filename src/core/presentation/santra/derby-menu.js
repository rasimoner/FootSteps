import { setDerbyTactics } from './derby.js';
const el = id => document.getElementById(id);
const plans = [...document.querySelectorAll('[data-plan]')];

function matchStats(sim) {
  const {home,away} = sim.statistics.teams;
  const fields = { shots:'Şut', shotsOnTarget:'İsabetli şut', completedPasses:'Başarılı pas', saves:'Kurtarış', fouls:'Faul' };
  el('stats').replaceChildren();
  for (const [key, title] of Object.entries(fields)) {
    const row = document.createElement('p');
    for (const value of [home[key],title,away[key]]) {
      const part = document.createElement(typeof value === 'string' ? 'span' : 'strong');
      part.textContent = value;
      row.append(part);
    }
    el('stats').append(row);
  }
}

function showPanel(panel) {
  for (const id of ['stats','choices','guide']) el(id).hidden = id !== panel;
  el('help').textContent = panel === 'guide' ? 'Taktikler' : 'Kontroller';
}

export function updatePlan(game) {
  for (const button of plans) {
    const chosen = button.dataset.plan === game.plan;
    button.setAttribute('aria-pressed',String(chosen));
    if (chosen) el('tactic').lastElementChild.textContent = button.firstChild.textContent;
  }
}

export function bindDerbyMenu(actions) {
  function open(panel) {
    const sim = actions.game().simulation, ended = sim.match.phase === 'ended';
    actions.clear();
    el('sheet').hidden = false;
    el('result').textContent = ended ? 'Maç sonu  ·  ' + el('goals').textContent : 'Maç durdu';
    el('newMatch').textContent = 'Yeni maç';
    el('resume').hidden = ended;
    el('help').hidden = ended;
    matchStats(sim);
    showPanel(panel);
  }
  function close() {
    el('sheet').hidden = true;
    actions.clear();
  }
  for (const button of plans) button.onclick = () => {
    const game = actions.game();
    setDerbyTactics(game,button.dataset.plan);
    updatePlan(game);
    close();
  };
  el('tactic').onclick = () => open('choices');
  el('help').onclick = () => showPanel(el('guide').hidden ? 'guide' : 'choices');
  el('resume').onclick = close;
  el('pause').onclick = () => open('stats');
  el('newMatch').onclick = () => {
    if (actions.game().simulation.match.phase !== 'ended' && el('newMatch').textContent === 'Yeni maç') {
      el('newMatch').textContent = 'Baştan başlat?';
      return;
    }
    close();
    actions.restart();
  };
  return { open, close };
}
