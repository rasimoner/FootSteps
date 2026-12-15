import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { openStadiumGraph } from './stadium-audio-graph.js';
import { crowdAccent, stadiumBedChoice, stadiumSoundCues } from './stadium-sound-cues.js';

const AUDIO = SIM_VIEW_DATA.stadiumAudio;

function updateButton(button, state, status) {
  button.dataset.audioState = status;
  button.setAttribute('aria-pressed', String(state.wanted));
  const label = status === 'loading' ? 'Ses yükleniyor' : state.wanted ? 'Sesi kapat' : 'Sesi aç';
  button.setAttribute('aria-label', label);
  button.title = label;
  button.textContent = state.wanted ? 'Ses açık' : 'Ses kapalı';
}

function setAudibility(state) {
  const next = Boolean(state.graph && state.wanted && state.latest?.playing && !document.hidden);
  if (next === state.audible) return;
  state.audible = next;
  state.graph?.enable(next);
  state.previous = state.latest?.physicsTime;
  state.ambience.since = state.previous;
}

async function startFromGesture(button, state) {
  try {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) throw new Error('Web Audio unavailable');
    state.context ??= new Audio();
    updateButton(button, state, state.graph ? 'ready' : 'loading');
    // Safari requires resume in the button gesture, before the network await.
    await state.context.resume();
    state.pending ??= openStadiumGraph(state.context);
    state.graph = await state.pending;
    updateButton(button, state, state.wanted ? 'ready' : 'off');
  } catch {
    state.wanted = false;
    state.pending = null;
    updateButton(button, state, 'blocked');
  }
  setAudibility(state);
}

function toggle(button, state) {
  state.wanted = !state.wanted;
  if (state.wanted) return void startFromGesture(button, state);
  setAudibility(state);
  updateButton(button, state, 'off');
}

function observeFrame(state, frame, { response, playing, userHome, score }) {
  state.latest = { playing, physicsTime: frame.physicsTime };
  setAudibility(state);
  if (state.audible) updateBed(state, score);
  const from = state.previous;
  state.previous = frame.physicsTime;
  if (!state.audible || from == null || frame.physicsTime <= from || frame.physicsTime - from > AUDIO.maxFrameGap) return;
  state.graph.level('home', Math.max(response.home, response.homeSurge));
  state.graph.level('away', Math.max(response.away, response.awaySurge));
  const cues = stadiumSoundCues(frame, { from, userHome });
  playEvents(state, frame, cues);
  playAccent(state, frame, response);
}

function playEvents(state, frame, cues) {
  if (cues.some(cue => cue.sound !== 'shot')) {
    state.graph.stopAccent();
    state.ambience.since = frame.physicsTime;
  }
  for (const cue of cues) {
    state.graph.play(cue, frame.matchTime);
    state.button.dataset.lastStadiumCue = `${cue.sound}:${cue.side}`;
  }
}

function playAccent(state, frame, response) {
  const cue = crowdAccent(frame, response, state.ambience);
  if (!cue) return;
  state.graph.accent(cue);
  state.ambience = { since: frame.physicsTime, sequence: state.ambience.sequence + 1 };
  state.button.dataset.lastStadiumAccent = `${cue.sound}:${cue.side}`;
}

function updateBed(state, score) {
  const profile = stadiumBedChoice(score);
  if (profile === state.bed) return;
  state.graph.bedProfile(profile);
  state.bed = profile;
  state.button.dataset.stadiumBed = profile;
}

export function createStadiumAudio(button) {
  const state = { button, wanted: false, audible: false, ambience: { since: 0, sequence: 0 }, bed: 'bed' };
  button.dataset.stadiumBed = state.bed;
  button.addEventListener('click', () => toggle(button, state));
  document.addEventListener('visibilitychange', () => setAudibility(state));
  updateButton(button, state, 'off');
  return {
    observe: (frame, options) => observeFrame(state, frame, options),
    stop() {
      state.latest = undefined;
      state.previous = undefined;
      delete button.dataset.lastStadiumCue;
      delete button.dataset.lastStadiumAccent;
      setAudibility(state);
    }
  };
}
