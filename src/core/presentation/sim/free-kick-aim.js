import { Vector3 } from 'three';
import SANTRA_DATA from '../../../data/santra.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import { freeKickAimMetres, freeKickBendMetres, freeKickCurveOffset } from '../../sim/free-kick-curve.js';
import './free-kick-aim.css';

const settings = SANTRA_DATA.careerFreeKick;
const guideSteps = 12;
const menu = `<div class="sim-frikik" hidden aria-label="Frikik nişanı">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline/></svg>
  <span class="sim-frikik-reticle" aria-hidden="true"></span>
  <button type="button" data-frikik-aim="-1" aria-label="Hedefi sola kaydır">‹</button>
  <button type="button" data-frikik-aim="1" aria-label="Hedefi sağa kaydır">›</button>
  <div class="sim-frikik-styles" role="group" aria-label="Şut türü">
    <button type="button" data-frikik-style="normal" aria-pressed="true">Normal</button>
    <button type="button" data-frikik-style="placed" aria-pressed="false">Plase</button>
    <button type="button" data-frikik-style="chip" aria-pressed="false">Aşırtma</button>
    <button type="button" data-frikik-style="hard" aria-pressed="false">Sert</button>
  </div>
  <output class="sim-frikik-curve">Falso · Joystick</output>
</div>`;

function bindAimArrow(button, nudge) {
  let delay, repetition;
  const release = () => { clearTimeout(delay); clearInterval(repetition); };
  const step = () => nudge(Number(button.dataset.frikikAim));
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (event.button !== 0) return;
    release();
    button.setPointerCapture(event.pointerId);
    step();
    delay = setTimeout(() => { repetition = setInterval(step, settings.aimRepeatMs); }, settings.aimHoldDelayMs);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release);
  button.addEventListener('click', event => { if (event.detail === 0) step(); });
  return release;
}

function paintGuide(path, frame, { camera, aim, curve }) {
  const restart = frame.ball.restart;
  const direction = frame.players.find(player => player.id === restart?.takerId)?.direction;
  if (!direction) { path.removeAttribute('points'); return; }
  const spot = restart.position, goalX = direction * MATCH_SIM_DATA.pitch.length / 2;
  const endZ = direction * aim, bend = freeKickBendMetres(curve, direction), point = new Vector3();
  const points = Array.from({length:guideSteps + 1}, (_, index) => {
    const t = index / guideSteps;
    point.set(spot.x + (goalX - spot.x) * t, SIM_VIEW_DATA.freeKickCamera.focusHeight * t,
      spot.y + (endZ - spot.y) * t + freeKickCurveOffset(t, bend)).project(camera);
    return `${((1+point.x)*50).toFixed(2)},${((1-point.y)*50).toFixed(2)}`;
  });
  path.setAttribute('points', points.join(' '));
}

export function createFreeKickAim(container) {
  container.insertAdjacentHTML('beforeend', menu);
  const widget = container.querySelector('.sim-frikik'), path = widget.querySelector('polyline'), output = widget.querySelector('output');
  const styles = [...widget.querySelectorAll('[data-frikik-style]')];
  let aim = 0, curve = 0, kind = 'normal';
  const nudge = direction => { if (!widget.hidden) aim = freeKickAimMetres(aim + direction * settings.aimStepMetres); };
  const releases = [...widget.querySelectorAll('[data-frikik-aim]')].map(button => bindAimArrow(button,nudge));
  const pick = value => {
    kind = value;
    for (const button of styles) button.setAttribute('aria-pressed',String(button.dataset.frikikStyle === value));
  };
  for (const button of styles) button.addEventListener('click', () => pick(button.dataset.frikikStyle));
  function clear() {
    if (widget.hidden) return;
    releases.forEach(stop => stop());
    widget.hidden = true;
    aim = curve = 0;
    pick('normal');
  }
  function draw(frame, camera, visible) {
    if (!visible) { clear(); return; }
    widget.hidden = false;
    paintGuide(path, frame, { camera, aim, curve });
    const message = curve ? `Falso ${curve < 0 ? 'sol' : 'sağ'} %${Math.round(Math.abs(curve)*100)}` : 'Falso · Joystick';
    if (output.textContent !== message) output.textContent = message;
  }
  function steer(pad) {
    if (!widget.hidden && pad.touchSteering) curve = Math.abs(pad.x) > SANTRA_DATA.stick.deadZone ? pad.x : 0;
  }
  function shot(input) {
    if (widget.hidden || input.action !== 'shot') return input;
    return { ...input, kind: input.kind && input.kind !== 'fake' ? input.kind : kind, freeKickControl: { aim, curve } };
  }
  return { draw, clear, steer, shot, get aim() { return aim; } };
}
