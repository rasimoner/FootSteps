import { derbyCanShoot, derbyInputPhase } from '../../match/team-control.js';

const names = { kickoff:'Santra', goalKick:'Aut', corner:'Korner', throwIn:'Taç', penalty:'Penaltı', freeKick:'Serbest vuruş' };
const label = (element,value) => { if (element.textContent !== value) element.textContent = value; };

function hint(game,el) {
  const kind = game.waiting;
  if (!kind) return;
  const button = { penalty:'ŞUT', freeKick:'PAS veya ŞUT', throwIn:'AT' }[kind] ?? 'PAS';
  const indirect = kind === 'freeKick' && !derbyCanShoot(game);
  label(el('hint').firstChild,indirect ? 'Endirekt serbest vuruş' : names[kind]);
  const aim = kind === 'penalty' && game.separateTackles ? 'Sağa / sola nişan al' : 'Yön ver';
  label(el('hint').lastChild,aim+' · '+(indirect ? 'PAS' : button)+' basılı tut ve bırak');
}

export function renderActionButtons(game,el,compactDefense = false) {
  const waiting = derbyInputPhase(game), defending = game.defending;
  const combined = compactDefense && defending && !waiting;
  el('run').hidden = !!waiting;
  el('through').hidden = !!waiting || combined;
  const mark = el('mark');
  if (mark) {
    mark.hidden = !combined;
    label(mark,'Yakından Takip Et');
  }
  el('shoot').hidden = !derbyCanShoot(game) || combined;
  if (compactDefense) label(el('run'),combined?'Depar ve Baskı':'Depar');
  el('pass').hidden = waiting === 'penalty';
  renderActionLabels(el,{ waiting, defending });
  hint(game,el);
}

function renderActionLabels(el,{ waiting, defending }) {
  label(el('through'),defending?'Baskı':'Ara Pası');
  label(el('pass'),defending?'Değiştir':waiting==='throwIn'?'At':'Pas');
  const slide = el('slide');
  if (slide) {
    slide.hidden = !defending || !!waiting;
    label(slide,'Topa Kay');
  }
  label(el('shoot'),defending && !waiting ? (slide ? 'Müdahale' : 'Topa Kay') : 'Şut');
}
