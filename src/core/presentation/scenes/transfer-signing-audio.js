import { R } from '../../random.js';
import CUES from '../../../data/transfer-signing-audio.json';

export function transferSigningCues(star) {
  return star ? [CUES.paper, ...CUES.shutters] : [CUES.paper];
}

export function transferFoleySamples(rate, cue) {
  const samples = new Float32Array(Math.ceil(rate * cue.seconds));
  const texture = R(CUES.seed + Math.round(cue.cutoff));
  const cutoff = 1 - Math.exp(-2 * Math.PI * cue.cutoff / rate);
  let low = 0, previous = 0;
  for (let index = 0; index < samples.length; index++) {
    const seconds = index / rate;
    low += (texture() * 2 - 1 - low) * cutoff;
    const grain = low - previous;
    previous = low;
    samples[index] = cue.kind === 'paper' ? nibOnPaper(seconds, cue.seconds, grain) : cameraMechanism(seconds, cue, grain);
  }
  return samples;
}

function nibOnPaper(t, duration, grain) {
  const phase = t / duration;
  const swell = Math.sin(Math.PI * phase) ** 1.1;
  const nibStrokes = .28 + .72 * Math.abs(Math.sin(t * 23 + Math.sin(t * 12)));
  return grain * swell * nibStrokes;
}

function cameraMechanism(t, cue, grain) {
  const second = Math.max(0, t - cue.seconds * .31);
  const opening = Math.exp(-t * cue.decay) * Math.sin(t * 1750);
  const closing = second > 0 ? Math.exp(-second * cue.decay * 1.6) * Math.sin(second * 1140) : 0;
  return grain * (.62 * Math.exp(-t * cue.decay) + .32 * Math.exp(-second * cue.decay * 1.6) * Number(second > 0))
    + .22 * opening + .13 * closing;
}

function visibleSigning(screen) { return Boolean(screen?.isConnected) && !globalThis.document?.hidden; }

export function createTransferSigningAudio(Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext) {
  const played = new WeakSet();
  let context;
  return {
    async play(screen, star) {
      if (!Audio || !visibleSigning(screen) || played.has(screen)) return false;
      played.add(screen);
      try {
        context ??= new Audio();
        // Resume inside the existing transfer-accept or signing-screen tap on Safari.
        await context.resume();
        if (!visibleSigning(screen)) return false;
        launchSigningCues(context, screen, transferSigningCues(star));
        return true;
      } catch (error) {
        played.delete(screen);
        console.debug('Transfer signing sound unavailable', error);
        return false;
      }
    },
  };
}

function launchSigningCues(context, screen, cues) {
  const mix = context.createGain();
  mix.connect(context.destination);
  const sources = cues.map(cue => scheduleSigningCue(context, mix, cue));
  stopOnSceneExit(screen, sources, mix);
}

function scheduleSigningCue(context, mix, cue) {
  const data = transferFoleySamples(context.sampleRate, cue);
  const clip = context.createBuffer(1, data.length, context.sampleRate);
  clip.getChannelData(0).set(data);
  const source = context.createBufferSource(), level = context.createGain();
  source.buffer = clip; level.gain.value = cue.gain;
  source.connect(level); level.connect(mix);
  source.start(context.currentTime + cue.at);
  return source;
}

function stopOnSceneExit(screen, sources, mix) {
  const Observer = globalThis.MutationObserver;
  const observer = Observer && new Observer(() => {
    if (!screen.isConnected) { mix.disconnect(); observer.disconnect(); }
  });
  observer?.observe(screen.parentNode, { childList: true });
  sources.at(-1).onended = () => { observer?.disconnect(); mix.disconnect(); };
}

let transferAudio;
export function playTransferSigning(screen, star = false) {
  transferAudio ??= createTransferSigningAudio();
  return transferAudio.play(screen, star);
}
