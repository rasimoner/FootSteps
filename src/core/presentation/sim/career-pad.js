import { Vector3 } from 'three';
import { M } from '../../state.js';
import { careerControl, setCareerControl } from '../../match/team-control.js';
import { bindDerbyControls } from '../santra/derby-input.js';
import { renderActionButtons } from '../santra/action-labels.js';
import './career-pad.css';

function addPad(surface) {
  surface.querySelector('[data-scene-full]').insertAdjacentHTML('beforebegin',
    '<span class="sim-modes"><button type="button" data-pad="manager">Menajer</button><button type="button" data-pad="player">Oyuncu</button></span>');
  surface.insertAdjacentHTML('beforeend',`
    <div class="sim-pad" hidden>
      <span data-pad="marker"></span><span data-pad="feedback" hidden></span>
      <div data-pad="hint" hidden><b></b><small></small></div>
      <div data-pad="stick" aria-label="Yön"><span data-pad="knob"></span></div>
      <div data-pad="touch">
        <button type="button" data-pad="through">Ara Pası</button><button type="button" data-pad="shoot">Şut</button>
        <button type="button" data-pad="pass">Pas</button><button type="button" data-pad="run">Depar</button>
      </div>
      <div data-pad="meter" hidden><i></i></div>
    </div>`);
  const elements = new Map([...surface.querySelectorAll('[data-pad]')].map(node=>[node.dataset.pad,node]));
  elements.set('game',surface.querySelector('.sim-pad'));
  return id=>elements.get(id);
}

const state = () => careerControl(M);
const available = () => M?.experimental && !M.finished && M.reason !== 'half' && !M.requiredSubstitution && !M.skipExperimental;
const enabled = () => available() && !M.pause && state().manual && M.fieldView === '3d';

function pointToPlayer(marker,frame,camera) {
  const id = state().selectedId;
  const player = frame.players.find(p=>p.id===id);
  marker.hidden = !player;
  if (!player) return;
  const point = new Vector3().copy(player.position);
  point.y += 2.16;
  point.project(camera);
  marker.style.left = (1+point.x)*50+'%';
  marker.style.top = (1-point.y)*50+'%';
  marker.textContent = M.simulationNames[id] ?? String(player.number);
}

function describePad(element,session) {
  const { manual, selectedId, defending, waiting } = session;
  const surface = element('game').parentElement;
  surface.dataset.mode = manual ? 'player' : 'manager';
  surface.dataset.selected = manual ? selectedId : '';
  surface.dataset.defense = String(defending);
  surface.dataset.waiting = waiting ?? '';
  element('manager').setAttribute('aria-pressed',String(!manual));
  element('player').setAttribute('aria-pressed',String(manual));
  element('player').disabled = !available();
  element('game').hidden = !manual || !available();
}

export function createCareerPad(surface,enter) {
  const element = addPad(surface);
  const feedback = element('feedback');
  let expiry, previous = null;
  const signal = text => {
    feedback.textContent = text;
    feedback.hidden = false;
    clearTimeout(expiry);
    expiry = setTimeout(()=>{ feedback.hidden=true; },1000);
  };
  const controls = bindDerbyControls({ element, state, enabled, signal });
  function switchMode(manual) {
    controls.clear();
    feedback.hidden = true;
    if (M?.experimental && (available() || !manual)) setCareerControl(M,manual,controls.read);
  }
  function draw(frame,camera) {
    const session = state();
    if (previous !== session || !enabled()) controls.clear();
    previous = session;
    describePad(element,session);
    if (!session.manual) return;
    renderActionButtons(session,element);
    controls.draw();
    element('hint').hidden = !session.waiting;
    pointToPlayer(element('marker'),frame,camera);
  }
  element('player').onclick = () => { if (available()) { switchMode(true); enter(); } };
  element('manager').onclick = () => { switchMode(false); describePad(element,state()); };
  document.addEventListener('visibilitychange',controls.clear);
  return { draw, release:()=>switchMode(false) };
}
