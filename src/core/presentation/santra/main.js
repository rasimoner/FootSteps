import SANTRA_DATA from '../../../data/santra.json';
import { createSantraPilot, stepSantraPilot } from './pilot.js';
import { santraReceiver } from '../../match/pass-aim.js';
import { captureSimulationFrame } from '../../match/playback-frames.js';
import { sampleSimulationScene } from '../sim/scene-frame.js';
import { createBroadcast } from './broadcast.js';
import { attachControls } from './controls.js';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SANTRA_DEMO from '../../../data/santra-demo.json';

const el = id => document.getElementById(id);
const pad = { x: 0, y: 0, tap: null };
const { stepSeconds, epsilon } = MATCH_SIM_DATA.clock;
let session, broadcast, clear, playback, running, previous, animation, flash;
let ui;

function reset() {
  cancelAnimationFrame(animation);
  clearTimeout(flash);
  clear();
  el('pass').classList.remove('down');
  session = createSantraPilot();
  broadcast ??= createBroadcast(session.simulation.teams);
  running = false;
  ui = { selectedId: session.selectedId, passes: 0, kickTime: -1, cursor: 0, messageUntil: 0 };
  playback = { frame: captureSimulationFrame(session.simulation), accumulatorSeconds: 0 };
  el('outcome').hidden = el('feedback').hidden = true;
  el('hint').hidden = el('stick').hidden = el('touch').hidden = false;
  el('game').dataset.status = 'ready';
  el('game').dataset.release = '';
  paint();
}

function start() {
  if (session.end || running) return;
  running = true;
  previous = performance.now();
  el('hint').hidden = true;
  el('game').dataset.status = 'playing';
  animation = requestAnimationFrame(advance);
}

function pass() {
  if (session.end) return;
  el('pass').classList.add('down');
  clearTimeout(flash);
  flash = setTimeout(() => el('pass').classList.remove('down'), 185);
  if (!session.simulation.ball.flight) pad.tap = { x: pad.x, y: pad.y, pass: true };
  start();
}

function message(text) {
  ui.messageUntil = session.simulation.time + 1;
  el('feedback').textContent = text;
}

function updateEvents(simulation) {
  while (ui.cursor < simulation.events.length) {
    const event = simulation.events[ui.cursor++];
    if (event.type === 'pass') {
      ui.kickTime = event.time; ui.kicker = event.fromId;
      el('game').dataset.release = String(simulation.tick);
    }
    if (event.type === 'firstTouch' && event.success && event.toId !== ui.selectedId && session.selectedId === event.toId) {
      const name = SANTRA_DEMO.names[session.team.players.findIndex(p => p.id === event.toId)];
      message('Kontrol sende  ·  ' + name);
    }
  }
  ui.selectedId = session.selectedId;
  ui.passes = simulation.statistics.teams[session.team.id].completedPasses;
}

function step() {
  const input = pad.tap ?? pad;
  pad.tap = null;
  stepSantraPilot(session, input);
  updateEvents(session.simulation);
  playback.previousFrame = playback.frame;
  playback.frame = captureSimulationFrame(session.simulation);
  playback.accumulatorSeconds = Math.max(0, playback.accumulatorSeconds - stepSeconds);
}

function advance(now) {
  const seconds = Math.max(0, (now - previous) / 1000);
  previous = now;
  if (!document.hidden) playback.accumulatorSeconds += Math.min(seconds, SANTRA_DATA.maxFrameSeconds);
  while (!session.end && playback.accumulatorSeconds + epsilon >= stepSeconds) step();
  if (session.simulation.tick > 0) paint();
  if (session.end) finish();
  else animation = requestAnimationFrame(advance);
}

function paint() {
  const sim = session.simulation;
  ui.end = session.end;
  ui.targetId = sim.ball.flight?.toId ?? session.pending?.id ?? santraReceiver(session, pad)?.id;
  const frame = sampleSimulationScene(playback, { immediate: !!session.end });
  broadcast.render(frame, ui);
  const data = el('game').dataset;
  data.tick = String(sim.tick);
  data.selected = session.selectedId;
  data.owner = sim.ball.ownerId ?? '';
  data.passes = String(ui.passes);
  el('clock').textContent = '00:' + String(Math.floor(sim.time)).padStart(2, '0');
  el('feedback').hidden = sim.time >= ui.messageUntil || !!session.end;
}

function finish() {
  running = false;
  const labels = { lost: 'Top rakipte', stopped: 'Oyun durdu', time: 'Süre doldu' };
  el('game').dataset.status = session.end;
  el('result').textContent = labels[session.end];
  el('summary').textContent = ui.passes + ' başarılı pas · ' + session.simulation.time.toFixed(1).replace('.', ',') + ' saniye';
  el('outcome').hidden = false;
  el('stick').hidden = el('touch').hidden = true;
}

async function init() {
  await Promise.all([document.fonts.ready, ...['gs','fb','turf'].map(id => el(id).decode())]);
  clear = attachControls(pad, { start, pass, restart: reset });
  reset();
  addEventListener('resize', () => { broadcast.resize(); paint(); });
  document.addEventListener('visibilitychange', () => { previous = performance.now(); });
  el('game').addEventListener('contextmenu', e => e.preventDefault());
  if (!navigator.maxTouchPoints) el('hint').lastChild.textContent = 'Yön tuşlarıyla sür · Boşluk ile pas ver';
  el('boot').hidden = true;
}

init().catch(error => {
  el('msg').textContent = 'Saha açılamadı. WebGL destekleyen bir tarayıcıda açın. ' + error.message;
  console.error(error);
});
