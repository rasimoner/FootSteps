import { Vector3 } from 'three';
import { presentation } from '../registry.js';
import { M } from '../../state.js';
import { careerControl, derbyInputPhase, setCareerControl } from '../../match/team-control.js';
import { isShownByThumb } from '../santra/controls.js';
import { bindDerbyControls } from '../santra/derby-input.js';
import { hasHint, renderActionButtons } from '../santra/action-labels.js';
import { createFreeKickAim } from './free-kick-aim.js';
import { careerScreenDirection } from './career-screen-direction.js';
import { createCornerThumb } from './corner-thumb.js';
import { createShotAim } from './shot-aim.js';
import { createPassPointer } from './pass-pointer.js';
import { createBeatenMenCall } from './beaten-men-call.js';
import { createPassMark } from './pass-mark.js';
import { createTackleCue } from './tackle-cue.js';
import { createWonBallCall } from './won-ball-call.js';
import { createPassStreakCall } from './pass-streak-call.js';
import { createCallBoard } from './call-board.js';
import './career-pad.css';

function addPad(surface) {
  surface.querySelector('[data-scene-full]').insertAdjacentHTML('beforebegin',
    '<span class="sim-modes"><button type="button" data-pad="manager">Menajer</button><button type="button" data-pad="player">Oyuncu</button></span>');
  surface.insertAdjacentHTML('beforeend',`
    <div class="sim-pad" hidden>
      <div class="sim-keys">
        <span><b>↑ ↓ ← →</b> Yön <span class="run-key">· <b>E</b> <span class="attack-keys">Koşu</span><span class="defense-keys">Depar</span></span></span>
        <span class="attack-keys"><b>W</b> Ara pası · <b>A</b> Orta · <b>S</b> Pas · <b>D</b> Şut</span>
        <span class="defense-keys"><b>S</b> Baskı · <b>D</b> Müdahale (koşuda omuz) · <b>A</b> Topa Kay · <b>Q</b> Değiştir · <b>W</b> İkinci adam</span>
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
        <button type="button" data-pad="helper" aria-pressed="false" hidden>İkinci Adam</button>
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

const viewOfBall = ({ ball: { position } }, camera) => ({ position: new Vector3(position.x, 0, position.z), camera });

function readCameraInput(controls, views) {
  const input = controls.read(), isByThumb = isShownByThumb(controls.pad, input), aimed = () => views.pass.onScreen(views.shot.onScreen(input));
  const atCorner = views.cornerThumb.read(input, isByThumb && !views.corner ? aimed() : null);
  if (atCorner || !isByThumb) return atCorner ?? input;
  const view = views.corner ?? ((input.action === 'pass' && views.freeKick) || views.defense);
  if (view) return careerScreenDirection(input, view.position, view.camera);
  return aimed();
}

export function createCareerPad(surface,enter) {
  const element = addPad(surface);
  const aim = createFreeKickAim(element('game')), calls = createCallBoard(element('feedback')), { praise } = calls, cornerThumb = createCornerThumb();
  const pointers = [createShotAim(element('game')), createPassPointer(), createPassMark(element('game')), createPassStreakCall(praise), createBeatenMenCall(praise), createTackleCue(element('game'), element('run')), createWonBallCall(praise), calls], [shotAim, passAim] = pointers;
  let previous = null, steeringView, freeKickPassView, cornerView;
  const controls = bindDerbyControls({ element, state, enabled, signal: calls.answer, compactDefense: true });
  const readInput = () => aim.shot(readCameraInput(controls, { defense:state().defending ? steeringView : null, shot:shotAim, pass:passAim, freeKick:freeKickPassView, corner:cornerView, cornerThumb }));
  bindFreeKickStick(element('stick'), aim, controls.pad);
  function switchMode(manual) {
    clear();
    if (M?.experimental && (available() || !manual)) setCareerControl(M,manual,readInput);
  }
  function draw(frame,{ camera, ball },restartView) {
    const session = state();
    const freeKickView = restartView === 'freeKick';
    [freeKickPassView, cornerView] = [freeKickView, derbyInputPhase(session) === 'corner'].map(isOn => isOn ? viewOfBall(frame, camera) : null);
    cornerThumb.draw(camera, restartView);
    if (previous !== session || !enabled()) clear();
    previous = session;
    describePad(element,session);
    drawFreeKickAim(aim, frame, { camera, surface, active: freeKickView && session.waiting === 'freeKick' && enabled() });
    if (!session.manual) return;
    renderActionButtons(session,element,true);
    const selected = frame.players.find(player => player.id === session.selectedId);
    steeringView = selected && frame.phase === 'playing' ? { position: selected.position, camera } : null;
    controls.draw();
    for (const pointer of pointers) pointer.draw({ frame, selected, camera, shownBall: ball.position }, session, controls);
    element('hint').hidden = !hasHint(session);
    pointToPlayer(element('marker'),frame,camera);
  }
  element('player').onclick = () => { if (available()) { switchMode(true); enter(); } };
  element('manager').onclick = () => { switchMode(false); describePad(element,state()); };
  function clear() { controls.clear(); aim.clear(); cornerThumb.clear(); for (const pointer of pointers) pointer.clear(); }
  document.addEventListener('visibilitychange',clear);
  return { draw, clear, freeKickAim:()=>aim.aim };
}

function drawFreeKickAim(aim, frame, { camera, surface, active }) {
  surface.dataset.frikikAiming = String(active);
  aim.draw(frame, camera, active);
}

function bindFreeKickStick(stick, aim, pad) {
  for (const event of ['pointerdown','pointermove']) stick.addEventListener(event,()=>aim.steer(pad));
}
