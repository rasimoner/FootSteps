import { derbyCanShoot, derbyInputPhase } from '../../match/team-control.js';

const names = { kickoff:'Santra', goalKick:'Aut', corner:'Korner', throwIn:'Taç', penalty:'Penaltı', freeKick:'Serbest vuruş' };
const label = (element,value) => { if (element.textContent !== value) element.textContent = value; };

function hint(game,el) {
  const kind = game.waiting;
  if (!kind) return;
  const button = { penalty:'ŞUT', freeKick:'PAS veya ŞUT', throwIn:'AT' }[kind] ?? 'PAS';
  const indirect = kind === 'freeKick' && !derbyCanShoot(game);
  label(el('hint').firstChild,indirect ? 'Endirekt serbest vuruş' : names[kind]);
  label(el('hint').lastChild,'Yön ver · '+(indirect ? 'PAS' : button)+' basılı tut ve bırak');
}

export function renderActionButtons(game,el) {
  const waiting = derbyInputPhase(game), defending = game.defending;
  el('run').hidden = el('through').hidden = !!waiting;
  el('shoot').hidden = !derbyCanShoot(game);
  el('pass').hidden = waiting === 'penalty';
  label(el('through'),defending?'Baskı':'Ara Pası');
  label(el('pass'),defending?'Değiştir':waiting==='throwIn'?'At':'Pas');
  const slide = el('slide');
  if (slide) {
    slide.hidden = !defending || !!waiting;
    label(slide,'Topa Kay');
  }
  label(el('shoot'),defending && !waiting ? (slide ? 'Müdahale' : 'Topa Kay') : 'Şut');
  hint(game,el);
}
