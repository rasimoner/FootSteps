import { Vector3 } from 'three';
import { presentation } from '../registry.js';
import { M } from '../../state.js';
import { careerControl, setCareerControl } from '../../match/team-control.js';
import { bindDerbyControls } from '../santra/derby-input.js';
import { renderActionButtons } from '../santra/action-labels.js';
import { careerScreenDirection } from './career-screen-direction.js';
import './career-pad.css';

function addPad(surface) {
  surface.querySelector('[data-scene-full]').insertAdjacentHTML('beforebegin',
    '<span class="sim-modes"><button type="button" data-pad="manager">Menajer</button><button type="button" data-pad="player">Oyuncu</button></span>');
  surface.insertAdjacentHTML('beforeend',`
    <div class="sim-pad" hidden>
      <div class="sim-keys">
        <span><b>↑ ↓ ← →</b> Yön <span class="run-key">· <b>E</b> <span class="attack-keys">Koşu</span><span class="defense-keys">Depar</span></span></span>
        <span class="attack-keys"><b>W</b> Ara pası · <b>A</b> Orta · <b>S</b> Pas · <b>D</b> Şut</span>
        <span class="defense-keys"><b>S</b> Baskı · <b>D</b> Müdahale (koşuda omuz) · <b>A</b> Topa Kay · <b>Q</b> Değiştir</span>
        <span class="swipe-keys">S / D / E + <b>X ↑</b> · <b>Space →</b> · <b>C ↓</b> · <b>Sol Shift ←</b></span>
        <span class="restart-keys"><span class="pass-key"><b>S</b> Pas / At</span> <span class="shot-key"><b>D</b> Şut</span></span>
      </div>
      <span data-pad="marker"></span><span data-pad="feedback" hidden></span>
      <div data-pad="hint" hidden><b></b><small></small></div>
      <div data-pad="stick" aria-label="Yön"><span data-pad="knob"></span></div>
      <div data-pad="touch">
        <button type="button" data-pad="through">Ara Pası</button><button type="button" data-pad="shoot">Şut</button>
        <button type="button" data-pad="pass">Pas</button><button type="button" data-pad="run">Depar</button>
        <button type="button" data-pad="slide" hidden>Topa Kay</button>
      </div>
      <div data-pad="meter" hidden><i></i></div>
    </div>`);
  const elements = new Map([...surface.querySelectorAll('[data-pad]')].map(node=>[node.dataset.pad,node]));
  elements.set('game',surface.querySelector('.sim-pad'));
  return id=>elements.get(id);
}

const state = () => careerControl(M);
const available = () => M?.experimental && !M.finished && M.reason !== 'half' && !M.requiredSubstitution && !M.skipExperimental;
const enabled = () => available() && !M.pause && state().manual && M.fieldView === '3d' && M.activeTab === 'pitch' && !document.hidden && !isCutaway();

function isCutaway() { return presentation.simulation3d?.replaying || presentation.simulation3d?.celebrating; }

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
  let expiry, previous = null, steeringView;
  const signal = text => {
    feedback.textContent = text;
    feedback.hidden = false;
    clearTimeout(expiry);
    expiry = setTimeout(()=>{ feedback.hidden=true; },1000);
  };
  const controls = bindDerbyControls({ element, state, enabled, signal });
  function readInput() {
    const input = controls.read();
    return steeringView && state().defending && controls.pad.touchSteering
      ? careerScreenDirection(input, steeringView.position, steeringView.camera) : input;
  }
  function switchMode(manual) {
    controls.clear();
    feedback.hidden = true;
    if (M?.experimental && (available() || !manual)) setCareerControl(M,manual,readInput);
  }
  function draw(frame,camera) {
    const session = state();
    if (previous !== session || !enabled()) controls.clear();
    previous = session;
    describePad(element,session);
    if (!session.manual) return;
    renderActionButtons(session,element);
    const selected = frame.players.find(player => player.id === session.selectedId);
    steeringView = selected && frame.phase === 'playing' ? { position: selected.position, camera } : null;
    controls.draw();
    element('hint').hidden = !session.waiting;
    pointToPlayer(element('marker'),frame,camera);
  }
  element('player').onclick = () => { if (available()) { switchMode(true); enter(); } };
  element('manager').onclick = () => { switchMode(false); describePad(element,state()); };
  document.addEventListener('visibilitychange',controls.clear);
  return { draw, clear: controls.clear, release:()=>switchMode(false) };
}
