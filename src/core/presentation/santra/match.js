import { createDerby } from './derby.js';
import { stepDerby, toggleDerbyMode } from '../../match/team-control.js';
import { createDerbyFilm } from './film.js';
import { createBroadcast } from './broadcast.js';
import { derbyPose } from './derby-pose.js';
import { bindDerbyControls } from './derby-input.js';
import { bindDerbyMenu, updatePlan } from './derby-menu.js';
import { renderDerbyHud } from './derby-hud.js';
import { sampleSimulationScene } from '../sim/scene-frame.js';
import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SANTRA_DATA from '../../../data/santra.json';

const el = id => document.getElementById(id);
const { stepSeconds, epsilon } = MATCH_SIM_DATA.clock;
const view = {};
let game, playback, broadcast, menu, previous, cursor;
const paused = () => !el('sheet').hidden || document.hidden;
const ended = () => game.simulation.match.phase === 'ended';
const enabled = () => game.manual && !paused() && !view.film.active() && !ended();

function clear() {
  view.controls.clear();
  previous = performance.now();
}

function signal(text) {
  el('feedback').textContent = text;
  view.until = performance.now()+1400;
}

function restart() {
  game = createDerby();
  view.film = createDerbyFilm(game.simulation);
  playback = { frame:view.film.initial, accumulatorSeconds:0 };
  cursor = view.until = 0;
  for (const attr of ['release','shot','shown']) delete el('game').dataset[attr];
  broadcast ??= createBroadcast(game.simulation.teams,derbyPose);
  updatePlan(game);
  clear();
  paint();
}

function mode() {
  if (paused() || ended() || view.film.active()) return;
  toggleDerbyMode(game);
  clear();
  paint();
}

function pause() {
  if (ended()) return;
  if (paused()) menu.close();
  else menu.open('stats');
}

function bind() {
  view.controls = bindDerbyControls({ state:()=>game, enabled, signal, mode, pause });
  menu = bindDerbyMenu({ game:()=>game, restart, clear });
  el('player').onclick = () => { if (!game.manual) mode(); };
  el('manager').onclick = () => { if (game.manual) mode(); };
  el('review').onclick = () => { clear(); view.film.start(); };
  el('skip').onclick = () => { clear(); view.film.stop(); };
  addEventListener('resize',()=>{ broadcast.resize(); paint(); });
  document.addEventListener('visibilitychange',clear);
}

function processEvents() {
  const sim = game.simulation;
  while (cursor<sim.events.length) {
    const event = sim.events[cursor++];
    if (event.type==='pass' && event.teamId==='home') el('game').dataset.release = String(event.tick);
    if (event.type==='shot') el('game').dataset.shot = String(event.tick);
    const text = eventMessage(event);
    if (text) signal(text);
  }
}

function eventMessage(event) {
  if (event.type==='goal') return 'GOL!  ·  '+(event.teamId==='home'?'Galatasaray':'Fenerbahçe');
  if (event.type==='half') return 'Devre arası  ·  Kaleler değişiyor';
  if (event.type==='restartPosition') {
    const label = {freeKick:'Serbest vuruş',goalKick:'Aut',throwIn:'Taç',corner:'Korner',penalty:'Penaltı'};
    return label[event.kind]+'  ·  '+(event.teamId==='home'?'GS':'FB');
  }
  return {save:'Kurtarış',offside:'Ofsayt',foul:'Faul',redCard:'Kırmızı kart',yellowCard:'Sarı kart'}[event.type];
}

function advance() {
  const input = view.controls.read();
  if (game.waiting && !input.action) {
    playback.accumulatorSeconds = 0;
    return;
  }
  stepDerby(game,input);
  processEvents();
  playback.previousFrame = playback.frame;
  playback.frame = view.film.capture();
  playback.accumulatorSeconds = Math.max(0,playback.accumulatorSeconds-stepSeconds);
}

function paint() {
  const frame = view.film.active() ? view.film.sample() :
    sampleSimulationScene(playback, { immediate:ended() || !!game.waiting });
  const markers = renderDerbyHud(game,frame,view);
  view.controls.draw();
  broadcast.render(frame,markers);
  const data = el('game').dataset;
  if (!view.film.active() && frame.physicsTime > Number(data.release) * stepSeconds && data.release !== data.shown) {
    data.shown = data.release;
  }
}

function animate(now) {
  const seconds = Math.min(SANTRA_DATA.maxFrameSeconds,Math.max(0,now-previous)/1000);
  previous = now;
  if (enabled() && game.waiting && !view.controls.pad.request) {
    view.controls.draw();
  } else if (!paused() && !ended()) {
    if (view.film.active()) view.film.advance(seconds);
    else {
      playback.accumulatorSeconds += seconds;
      while (!ended() && playback.accumulatorSeconds+epsilon>=stepSeconds) advance();
    }
    paint();
    if (ended()) menu.open('stats');
  }
  requestAnimationFrame(animate);
}

async function boot() {
  await Promise.all([document.fonts.ready,...['gs','fb','turf'].map(id=>el(id).decode())]);
  bind();
  restart();
  el('boot').hidden = true;
  previous = performance.now();
  requestAnimationFrame(animate);
}
boot().catch(error=>{
  el('msg').textContent = 'Saha açılamadı. WebGL desteğini kontrol et. '+error.message;
  console.error(error);
});
