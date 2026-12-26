import { isPictureDue } from '../frame-pace.js';
import { introActors, introCamera, introClock, introRosters, matchIntroBeat, matchIntroKind } from './match-intro-direction.js';
import { createMatchIntroOverlay } from './match-intro-overlay.js';
import { createMatchIntroSet } from './match-intro-set.js';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const tune = SIM_VIEW_DATA.matchIntro;

export function createMatchIntroPlayer(stage, surface, callbacks) {
  return new MatchIntroPlayer(stage, surface, callbacks);
}

class MatchIntroPlayer {
  constructor(stage, surface, callbacks) {
    this.stage = stage; this.surface = surface; this.callbacks = callbacks;
    this.showSet = createMatchIntroSet(stage);
    this.overlay = createMatchIntroOverlay(surface, () => this.stop());
    this.active = false; this.animation = null;
  }

  start(frame, { match, captain, clubs }) {
    this.initial = frame; this.kind = matchIntroKind(match);
    if (this.kind !== 'league') this.showSet.setClub(clubs.home);
    this.teams = introRosters(frame, { userHome: match.userHome, captain });
    this.overlay.open({ kind: this.kind, clubs, teams: this.teams, names: match.simulationNames });
    this.active = true; this.lastShot = null; this.lastPicture = null;
    this.surface.dataset.simIntro = 'true';
    this.clock = introClock();
    this.draw(performance.now());
  }

  draw(now) {
    if (!this.active) return;
    if (!isPictureDue(now, this.lastPicture)) { this.animation = requestAnimationFrame(time => this.draw(time)); return; }
    this.lastPicture = now;
    const elapsed = this.clock(now);
    const beat = matchIntroBeat(elapsed, this.kind);
    if (!beat || !this.surface.isConnected) { this.stop(); return; }
    if (beat.name !== this.lastShot) this.callbacks.cut();
    this.lastShot = beat.name;
    this.showSet.show(beat);
    this.overlay.paint(beat);
    const canvas = this.stage.renderer.domElement;
    const frame = { ...this.initial, players: introActors(this.teams, beat), contacts: [], physicsTime: elapsed, goalScene: true };
    this.callbacks.draw(frame, { camera: introCamera(beat, canvas.clientWidth / Math.max(1, canvas.clientHeight)), beat, exterior: this.showSet.exterior });
    this.animation = requestAnimationFrame(time => this.draw(time));
  }

  stop(redraw = true) {
    if (!this.active) return;
    if (this.animation != null) cancelAnimationFrame(this.animation);
    this.active = false; this.animation = null;
    this.stage.ball.visible = this.stage.shadow.visible = true;
    this.showSet.show(null); this.overlay.close();
    delete this.surface.dataset.simIntro;
    this.callbacks.finish(redraw);
  }
}

export function introEligible(match, frame) {
  if (!match || match.pause || match.finished || match.skipExperimental) return false;
  return match.fieldView === '3d' && frame.tick === 0 && frame.phase === 'kickoff';
}

export function introAssetWait(now, started) { return started != null && now - started < tune.assetWaitMs; }
