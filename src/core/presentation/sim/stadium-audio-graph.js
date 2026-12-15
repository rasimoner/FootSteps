import SIM_VIEW_DATA from '../../../data/match-sim-view.json';

const AUDIO = SIM_VIEW_DATA.stadiumAudio;
const STADIUM_SILENCE_MOOD = AUDIO.noiseFloor + .005;

const audioFiles = [...Object.values(AUDIO.beds.score), ...Object.keys(AUDIO.volume), ...Object.keys(AUDIO.accents.volume)];
const pans = { home: AUDIO.homePan, away: AUDIO.awayPan };

function soundUrl(name) { return `${import.meta.env.BASE_URL}assets/stadium-audio/${name}.mp3`; }

function soften(context, parameter, { value, seconds = AUDIO.smoothSeconds }) {
  parameter.setTargetAtTime(value, context.currentTime, seconds);
}

function fieldPanner(context, { input, output, pan }) {
  if (!context.createStereoPanner) { input.connect(output); return null; }
  const stereo = context.createStereoPanner();
  stereo.pan.value = pan;
  input.connect(stereo).connect(output);
  return stereo;
}

async function loadSounds(context) {
  return Object.fromEntries(await Promise.all(audioFiles.map(async name => {
    const response = await fetch(soundUrl(name));
    if (!response.ok) throw new Error(`Stadium sound unavailable: ${name}`);
    return [name, await context.decodeAudioData(await response.arrayBuffer())];
  })));
}

function createBed(context, output, pan) {
  const gain = context.createGain();
  gain.gain.value = 0;
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2250;
  gain.connect(tone);
  fieldPanner(context, { input: tone, output, pan });
  return { gain, tone };
}

function startBed(context, { output, buffer, portion }) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(output);
  source.onended = () => source.disconnect();
  source.start(0, buffer.duration * portion);
  return source;
}

function fadeVoice(context, voice) {
  if (!voice) return;
  soften(context, voice.gain.gain, { value: 0, seconds: AUDIO.fadeSeconds });
  voice.source.stop(context.currentTime + AUDIO.fadeSeconds * 4);
}

function createOutput(context) {
  const gain = context.createGain(), compressor = context.createDynamicsCompressor();
  gain.gain.value = 0;
  compressor.threshold.value = -12;
  compressor.ratio.value = 4;
  gain.connect(compressor).connect(context.destination);
  return gain;
}

function createBedLayers(context, output, samples) {
  return Object.values(AUDIO.beds.score).map(name => {
    const input = context.createGain();
    input.gain.value = Number(name === 'bed');
    input.connect(output);
    return { name, input, buffer: samples[name] };
  });
}

function startBedLayers(context, layers, portion) {
  return layers.map(({ input, buffer }) => startBed(context, { output: input, buffer, portion }));
}

function crossfadeBeds(context, layers, selected) {
  for (const { name, input } of layers) soften(context, input.gain, {
    value: Number(name === selected), seconds: AUDIO.beds.crossfadeSeconds
  });
}

function controlBeds(context, output, samples) {
  const home = createBed(context, output, pans.home), away = createBed(context, output, pans.away);
  const homeLayers = createBedLayers(context, home.gain, samples);
  const awayLayers = createBedLayers(context, away.gain, samples);
  let loops = [];
  return {
    setTone(side, mood) {
      const { gain, tone } = side === 'away' ? away : home;
      const scale = (side === 'away' ? .58 : 1) * (mood < STADIUM_SILENCE_MOOD ? .31 : 1);
      soften(context, gain.gain, { value: scale * AUDIO.bedVolume * (.36 + mood * .94) });
      soften(context, tone.frequency, { value: 1220 + 4100 * mood });
    },
    select(name) {
      crossfadeBeds(context, homeLayers, name);
      crossfadeBeds(context, awayLayers, name);
    },
    start() {
      if (!loops.length) loops = [...startBedLayers(context, homeLayers, 0),
        ...startBedLayers(context, awayLayers, AUDIO.beds.awayOffset)];
    },
    stop() {
      for (const loop of loops) loop.stop(context.currentTime + AUDIO.fadeSeconds * 4);
      loops = [];
    }
  };
}

function goalDuration(side, matchSeconds) {
  if (side === 'away') return AUDIO.awayGoalSeconds;
  return matchSeconds >= AUDIO.lateGoalSeconds ? AUDIO.goalLongSeconds : AUDIO.goalShortSeconds;
}

function voiceSettings(samples, cue, matchSeconds) {
  const { sound, side } = cue, goal = sound === 'goal', visitingGoal = goal && side === 'away';
  const time = goal ? Math.min(samples.goal.duration, goalDuration(side, matchSeconds)) : samples[sound].duration;
  const reaction = goal || sound === 'miss';
  return { buffer: samples[sound], time, goal, cutoff: visitingGoal ? 2600 : 7600,
    gain: AUDIO.volume[sound] * (visitingGoal ? AUDIO.awayGoalGain : 1), pan: reaction ? pans[side] : 0 };
}

function startVoice(context, output, settings) {
  const source = context.createBufferSource(), gain = context.createGain(), tone = context.createBiquadFilter();
  const { buffer, time, goal, cutoff, pan, rate } = settings;
  const at = context.currentTime;
  source.buffer = buffer;
  source.playbackRate.value = rate;
  gain.gain.value = settings.gain;
  if (goal) {
    gain.gain.setValueAtTime(settings.gain, at + time - .65);
    gain.gain.linearRampToValueAtTime(0, at + time);
  }
  tone.type = 'lowpass';
  tone.frequency.value = cutoff;
  source.connect(gain).connect(tone);
  const panner = fieldPanner(context, { input: tone, output, pan });
  source.start(at);
  source.stop(at + time);
  return { source, gain, clean: () => { source.disconnect(); gain.disconnect(); tone.disconnect(); panner?.disconnect(); } };
}

function controlVoices(context, output, samples) {
  let sequence = 0;
  const active = new Set();
  function removeOldest() {
    if (active.size < AUDIO.maxVoices) return;
    const oldest = active.values().next().value;
    fadeVoice(context, oldest);
    active.delete(oldest);
  }
  return {
    stop() {
      for (const voice of active) fadeVoice(context, voice);
      active.clear();
    },
    play(cue, matchSeconds) {
      removeOldest();
      const settings = voiceSettings(samples, cue, matchSeconds);
      settings.rate = AUDIO.variation[sequence++ % AUDIO.variation.length];
      const voice = startVoice(context, output, settings);
      active.add(voice);
      voice.source.onended = () => { active.delete(voice); voice.clean(); };
    }
  };
}

function controlAccents(context, output, samples) {
  let current = null;
  function stop() {
    fadeVoice(context, current);
    current = null;
  }
  function play({ sound, side }) {
    stop();
    const buffer = samples[sound];
    const scale = side === 'away' ? AUDIO.accents.awayGain : 1;
    const voice = startVoice(context, output, { buffer, time: buffer.duration, cutoff: 3600, pan: pans[side],
      gain: AUDIO.accents.volume[sound] * scale, rate: 1 });
    current = voice;
    voice.source.onended = () => {
      voice.clean();
      if (current === voice) current = null;
    };
  }
  return { stop, play };
}

export async function openStadiumGraph(context) {
  const samples = await loadSounds(context), output = createOutput(context);
  const beds = controlBeds(context, output, samples), voices = controlVoices(context, output, samples);
  const accents = controlAccents(context, output, samples);
  return {
    enable(active) {
      soften(context, output.gain, { value: active ? .90 : 0, seconds: AUDIO.fadeSeconds });
      if (active) beds.start();
      else { accents.stop(); beds.stop(); voices.stop(); }
    },
    level: beds.setTone,
    bedProfile: beds.select,
    accent: accents.play,
    stopAccent: accents.stop,
    play: voices.play
  };
}
