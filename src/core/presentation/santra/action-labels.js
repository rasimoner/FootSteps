import { derbyCanShoot, derbyInputPhase } from '../../match/team-control.js';

const names = { kickoff:'Santra', goalKick:'Aut', corner:'Korner', throwIn:'Taç', penalty:'Penaltı', freeKick:'Serbest vuruş' };
const CORNERS = { nearPost:'Ön direk', centre:'Orta', farPost:'Arka direk', short:'Kısa korner' };
const label = (element,value) => { if (element.textContent !== value) element.textContent = value; };

// He has pressed already, and nobody has begun yet.
const isAskedEarly = ({ simulation: { ball: { restart } } }) => !!restart?.input && (restart.stage === 'positioning' || restart.stage === 'held');

export const hasHint = game => !!game.waiting || !!derbyInputPhase(game) && isAskedEarly(game);

function hint(game,el) {
  const kind = derbyInputPhase(game);
  if (!hasHint(game)) return;
  const early = game.separateTackles ? careerHint(game,kind) : null;
  if (early) {
    label(el('hint').firstChild,names[kind]);
    label(el('hint').lastChild,early);
    return;
  }
  const button = { penalty:'ŞUT', freeKick:'PAS veya ŞUT', throwIn:'AT' }[kind] ?? 'PAS';
  const indirect = kind === 'freeKick' && !derbyCanShoot(game);
  label(el('hint').firstChild,indirect ? 'Endirekt serbest vuruş' : names[kind]);
  const aim = kind === 'penalty' && game.separateTackles ? 'Sağa / sola nişan al' : 'Yön ver';
  label(el('hint').lastChild,aim+' · '+(indirect ? 'PAS' : button)+' basılı tut ve bırak');
}

function careerHint(game,kind) {
  if (kind === 'corner') return cornerHint(game);
  if (isAskedEarly(game)) return 'Hazır olur olmaz oynanacak';
  if (kind === 'throwIn') return 'Yönle adamını seç · AT';
  return game.othersMove && kind !== 'penalty' ? 'Hemen oyna ya da takımını bekle' : null;
}

// Where his thumb shows it to go now.
const cornerHint = game => `${CORNERS[game.cornerFor] ?? CORNERS.centre} · ${isAskedEarly(game) ? 'hazır olur olmaz' : 'PAS'}`;

export function renderActionButtons(game,el,compactDefense = false) {
  const waiting = derbyInputPhase(game), defending = game.defending;
  const combined = compactDefense && defending && !waiting;
  el('run').hidden = !!waiting;
  el('through').hidden = !!waiting || combined;
  renderHelpButton(game,el('helper'),combined);
  el('shoot').hidden = !derbyCanShoot(game) || combined;
  if (compactDefense) label(el('run'),combined?defenceLabel(game):'Depar');
  el('pass').hidden = waiting === 'penalty';
  renderActionLabels(el,{ waiting, defending });
  hint(game,el);
}

const defenceLabel = ({ clearsNext }) => clearsNext ? 'Uzaklaştır' : 'Depar ve Baskı';

// It stays lit for as long as a team-mate presses for him.
function renderHelpButton({ callsHelp },button,isShown) {
  if (!button) return;
  button.hidden = !isShown;
  button.setAttribute('aria-pressed',String(callsHelp));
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
