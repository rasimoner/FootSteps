import { paintSimulationRadar } from '../sim/scene-radar.js';
import { derbyReceiver, derbyCanShoot, derbyInputPhase } from './derby.js';

const el = id => document.getElementById(id);
const clubs = {home:{primaryColor:'#ff5558'},away:{primaryColor:'#ffe150'}};
const names = { kickoff:'Santra', goalKick:'Aut', corner:'Korner', throwIn:'Taç', penalty:'Penaltı', freeKick:'Serbest vuruş' };
const two = n => String(Math.floor(n)).padStart(2,'0');
const label = (element,value) => { if (element.textContent !== value) element.textContent = value; };

function renderBoard(game) {
  const sim = game.simulation, { score, half } = sim.match;
  label(el('goals'),score.home+' – '+score.away);
  label(el('clock'),two(sim.matchTime/60)+':'+two(sim.matchTime%60));
  label(el('half'),half+'. YARI');
  label(el('arrow'),game.team.direction>0?'→':'←');
}

function hint(game) {
  const kind = game.waiting;
  if (!kind) return;
  const button = { penalty:'ŞUT', freeKick:'PAS veya ŞUT', throwIn:'AT' }[kind] ?? 'PAS';
  const indirect = kind === 'freeKick' && !derbyCanShoot(game);
  label(el('hint').firstChild,indirect ? 'Endirekt serbest vuruş' : names[kind]);
  label(el('hint').lastChild,'Yön ver · '+(indirect ? 'PAS' : button)+' basılı tut ve bırak');
}

function renderInputs(game,replay) {
  const { manual, defending } = game;
  const waiting = derbyInputPhase(game);
  const visible = manual && !replay;
  el('tools').hidden = replay;
  el('skip').hidden = !replay;
  el('stick').hidden = el('touch').hidden = !visible;
  el('hint').hidden = !game.waiting || replay;
  el('run').hidden = el('through').hidden = !!waiting;
  el('shoot').hidden = !derbyCanShoot(game);
  el('pass').hidden = waiting === 'penalty';
  label(el('through'),defending?'Baskı':'Ara Pası');
  label(el('pass'),defending?'Değiştir':waiting==='throwIn'?'At':'Pas');
  label(el('shoot'),defending?'Topa Kay':'Şut');
  el('manager').setAttribute('aria-pressed',String(!manual));
  el('player').setAttribute('aria-pressed',String(manual));
  hint(game);
}

function describe(game,replay) {
  const sim = game.simulation, ball = sim.ball;
  const data = el('game').dataset;
  data.mode = game.manual?'player':'manager';
  data.tick = String(sim.tick);
  data.phase = sim.match.phase;
  data.half = String(sim.match.half);
  data.plan = game.plan;
  data.waiting = game.waiting ?? '';
  data.selected = game.selectedId;
  data.owner = ball.ownerId ?? '';
  data.carry = ball.carry?.playerId ?? '';
  data.defense = String(game.defending);
  data.homePasses = String(sim.statistics.teams.home.passes);
  data.replay = String(replay);
}

function target(game,pad) {
  if (game.defending) return null;
  const {match,ball} = game.simulation;
  if (game.waiting === 'penalty') return null;
  if (game.waiting) return (ball.restart ?? match.restart)?.receiverId;
  if (ball.flight) return ball.flight.toId;
  return derbyReceiver(game,pad)?.id;
}

export function renderDerbyHud(game,frame,view) {
  const replay = view.film.active();
  renderBoard(game);
  renderInputs(game,replay);
  describe(game,replay);
  el('review').hidden = replay || !view.film.available() || frame.phase !== 'goal';
  el('feedback').hidden = !!game.waiting || replay || performance.now()>view.until;
  paintSimulationRadar(el('radar'),frame,clubs);
  return { selectedId:game.selectedId, targetId:target(game,view.controls.pad),
    end:replay || !game.manual || frame.phase === 'ended' };
}
