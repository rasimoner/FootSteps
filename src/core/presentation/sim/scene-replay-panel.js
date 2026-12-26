import { isPictureDue } from '../frame-pace.js';
import { drawScenePicture } from './scene-picture.js';
import { bindReplayTimeline } from './replay-timeline.js';
import { createGoalReplaySequence } from './goal-replay-sequence.js';
import { observedSimulationGoal } from './scene-atmosphere.js';
import { createSimulationReplay, replaySpeed } from './scene-replay.js';
import { STAR_MOVES } from '../match3d/newview/replay.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

export function createSimulationReplayPanel(stage, surface, callbacks) { return new SimulationReplayPanel(stage, surface, callbacks); }

class SimulationReplayPanel {
  constructor(stage, surface, callbacks) {
    this.stage = stage; this.surface = surface; this.callbacks = callbacks;
    this.replay = createSimulationReplay(stage.runtime, stage.ball, stage.camera);
    this.goalSequence = createGoalReplaySequence(goal => this.startGoal(goal));
    this.celebrationSkip = this.addCelebrationSkip();
    this.panel = document.createElement('div');
    this.panel.className = 'sim-replay'; this.panel.hidden = true;
    this.panel.innerHTML = `<div class=sim-replay-heading><b></b><span></span><button type=button data-replay-skip aria-label="Tekrarı atla">Atla</button></div>
      <div class=sim-replay-angles role=group aria-label="Tekrar kamerası">
        <button type=button data-replay-camera=broadcast aria-pressed=true>Yayın</button>
        <button type=button data-replay-camera=player aria-pressed=false>Oyuncu Arkası</button>
        <button type=button data-replay-camera=goal aria-pressed=false>Kale Arkası</button>
      </div>
      <div class=sim-replay-card><strong></strong><span></span></div><input class=sim-replay-track type=range min=0 max=100 step=1 value=0 aria-label="Tekrarı ileri geri sar">`;
    this.timeline = bindReplayTimeline(this.panel.querySelector('input'));
    surface.append(this.panel);
    this.panel.querySelector('[data-replay-skip]').addEventListener('click', () => this.stop(this.manualReview));
    this.bindCameraControls();
    this.animation = null;
  }

  bindCameraControls() {
    this.angleButtons = [...this.panel.querySelectorAll('[data-replay-camera]')];
    for (const button of this.angleButtons) button.addEventListener('click', () => this.chooseCamera(button.dataset.replayCamera));
  }

  chooseCamera(mode) {
    const canvas = this.stage.renderer.domElement;
    if (this.replay.selectCamera(mode, canvas.clientWidth / canvas.clientHeight)) {
      this.paintCameraChoice(mode);
      this.repaintRequested = true;
    }
  }

  paintCameraChoice(mode) {
    for (const button of this.angleButtons) button.setAttribute('aria-pressed', String(button.dataset.replayCamera === mode));
    this.panel.dataset.replayView = mode;
  }

  addCelebrationSkip() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sim-celebration-skip';
    button.textContent = 'Atla';
    button.setAttribute('aria-label', 'Gol ve tribün sevincini atla');
    button.hidden = true;
    button.addEventListener('click', () => this.goalSequence.skip());
    this.surface.append(button);
    return button;
  }

  get active() { return this.replay.active; }

  goalConsumed(frame) { return this.goalSequence.consumed(frame); }

  hideCelebrationSkip() { this.celebrationSkip.hidden = true; }

  record(frame, { paused, automatic, showGoals }) {
    this.replay.record(frame);
    this.surface.querySelector('[data-scene-replay]').disabled = !paused || !this.replay.canStart;
    const goal = observedSimulationGoal(frame);
    this.goalSequence.observe(frame, { allowed: showGoals, recorded: !!goal && this.replay.canStartGoal(goal) });
    this.celebrationSkip.hidden = !this.goalSequence.canSkip;
    if (this.replay.startAutomatic(frame.physicsTime, automatic)) this.show();
  }

  start(paused, manualReview = false) {
    if (!paused || !this.replay.start()) return;
    this.show(manualReview);
  }

  startGoal(goal) {
    if (!this.replay.startGoal(goal)) return false;
    this.hideCelebrationSkip();
    this.show();
    return true;
  }

  show(manualReview = false) {
    this.manualReview = manualReview;
    this.repaintRequested = true;
    const event = this.replay.metadata;
    this.callbacks.opened();
    this.paintCameraChoice(event.view);
    this.panel.querySelector('.sim-replay-heading b').textContent = event.type === 'goal' ? 'GOL TEKRARI' : 'TEKRAR · YILDIZ KAMERASI';
    this.panel.querySelector('.sim-replay-heading span').textContent = `${String(replaySpeed(event)).replace('.', ',')}×`;
    const closeButton = this.panel.querySelector('[data-replay-skip]');
    closeButton.textContent = manualReview ? 'Geri' : 'Atla';
    closeButton.setAttribute('aria-label', manualReview ? 'Geri' : 'Tekrarı atla');
    this.panel.querySelector('strong').textContent = STAR_MOVES[event.kind]?.name ?? 'GOL';
    this.panel.querySelector('.sim-replay-card span').textContent = this.callbacks.name(event.fromId);
    this.panel.hidden = false; this.surface.dataset.simReplaying = 'true';
    this.previous = null; this.draw(performance.now());
  }

  draw(now) {
    if (!this.active) return;
    if (!isPictureDue(now, this.previous)) { this.animation = requestAnimationFrame(time => this.draw(time)); return; }
    const canvas = this.stage.renderer.domElement;
    const seconds = this.previous == null ? 0 : Math.min(SIM_VIEW_DATA.camera.maximumFrameSeconds, (now - this.previous) / 1000);
    this.previous = now;
    if (this.drawReplayFrame(seconds, canvas.clientWidth / canvas.clientHeight)) this.renderFrame();
    if (this.replay.complete && !this.timeline.dragging && !this.manualReview) this.stop();
    else this.animation = requestAnimationFrame(time => this.draw(time));
  }

  renderFrame() {
    this.stage.shadow.position.x = this.stage.ball.position.x;
    this.stage.shadow.position.z = this.stage.ball.position.z;
    this.callbacks.drawn(this.replay.metadata.time);
    drawScenePicture(this.stage);
  }

  drawReplayFrame(seconds, aspect) {
    const seek = this.timeline.takeSeek();
    const heldFinalFrame = this.manualReview && this.replay.complete && seek == null;
    if (heldFinalFrame && !this.repaintRequested && aspect === this.lastAspect) return false;
    if (seek != null) this.replay.seek(seek, aspect);
    else if (!this.timeline.dragging) this.replay.advance(seconds, aspect);
    this.timeline.paint(this.replay.metadata);
    this.lastAspect = aspect;
    this.repaintRequested = false;
    return true;
  }

  stop(returnToMenu = false) {
    if (this.animation != null) cancelAnimationFrame(this.animation);
    this.animation = null; this.timeline.reset(); this.replay.stop(); this.panel.hidden = true;
    this.surface.dataset.simReplaying = 'false'; this.callbacks.closed(returnToMenu);
  }

  dispose() {
    if (this.animation != null) cancelAnimationFrame(this.animation);
    this.timeline.reset(); this.replay.stop(); this.panel.remove(); this.celebrationSkip.remove();
    delete this.surface.dataset.simReplaying;
  }
}
