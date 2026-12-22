/* V7.2 live clock and event renderer. Simulation time is never derived from frame count. */
import { M } from '../state.js';
import { shouldPauseForScheduledPlan } from './scheduled-plans.js';
import { presentation } from '../presentation/registry.js';
import { userSide } from './match-support.js';
import { paintLivePitch } from '../presentation/match-pitch-render.js';
import { resolveUnfillableSubstitution } from '../match/career-substitution.js';
import { save } from '../save.js';
import { changed } from '../hooks.js';
import { userSquad } from './user-team.js';
import { advanceExperimentalFrame, advanceExperimentalSimulation, projectExperimentalPlayback, pauseExperimentalMatch, resumeExperimentalMatch } from './experimental-match.js';
import { historicalMatchRuntime } from './historical-match-runtime.js';
import { prepareExperimentalFrame, recordExperimentalFrame } from '../presentation/sim/frame-clock.js';
export const MATCH_MINUTE_MS = 30000 / 45;
// UI labels stay .5 / 1 / 2; each now plays at half its former rate.
export const MATCH_PLAYBACK_SCALE = .5;
export const matchPlaybackRate = () => (M?.speed || 1) * MATCH_PLAYBACK_SCALE;
export let liveFrame = null, liveLastFrame = null, liveLastPaint = 0;
// the next frame starts the live clock afresh (no catching up on the time the match screen was away)
export function resetLiveFrame() { liveLastFrame = null; }
export const matchSecond = () => Math.min(5400,Math.max(0,Number.isFinite(M?.matchElapsedSeconds)?M.matchElapsedSeconds:0));
export const clockFromSeconds = seconds => {
  const total=Math.floor(Math.min(5400,Math.max(0,seconds)));
  return `${String(Math.floor(total/60)).padStart(2,'0')}:${String(total%60).padStart(2,'0')}`;
};
export const matchClock = () => {
  return clockFromSeconds(matchSecond());
};
export function ensureLiveState() {
  if (!M) return;
  const legacy=Object.getOwnPropertyDescriptor(M,'clockSeconds');
  if(!Number.isFinite(M.matchElapsedSeconds))M.matchElapsedSeconds=Number.isFinite(legacy?.value)?legacy.value:(Number.isFinite(M.min)?M.min*60:0);
  M.matchElapsedSeconds=Math.min(5400,Math.max(0,M.matchElapsedSeconds));
  // Old save/API compatibility without keeping a second serialized clock.
  if(!legacy||'value' in legacy){delete M.clockSeconds;Object.defineProperty(M,'clockSeconds',{
    configurable:true,get(){return this.matchElapsedSeconds},set(value){this.matchElapsedSeconds=value}
  });}
  M.min=Math.floor(M.matchElapsedSeconds/60);
  M.speed = [0.5, 1, 2].includes(M.speed) ? M.speed : 1;
  M.fieldView ??= '3d';
  M.minuteEvents ??= [];
  M.assistantNote ??= '';
  M.shoutLast ??= {};
  M.playerTouches ??= {};
  M.stats ??= {};
  M.stats.possessionsWon ??= [0, 0];
}
export function advanceLive(realSeconds) {
  if (!canAdvanceLive(realSeconds)) return 0;
  if (historicalMatchRuntime?.clock.liveTickBusy) return 0; // one football minute is processed exactly once, never re-entrantly
  if (M.experimental) {
    const elapsed = advanceExperimentalFrame(realSeconds);
    stopCheck();
    return elapsed;
  }
  return historicalMatchRuntime?.clock.advanceLegacyLive(realSeconds, stopCheck, ensureLiveState) ?? 0;
}
function canAdvanceLive(seconds) {
  return M && !M.pause && !M.finished && !['FINISHING','FINISHED'].includes(M.lifecycle) && Number.isFinite(seconds) && seconds > 0;
}
export function stopCheck() {
  if (!shouldPauseForScheduledPlan()) return false;
  presentation.simulation3d?.leaveForScheduledPlan?.();
  pauseLive('scheduled');
  return true;
}
export function setMatchSpeed(speed) {
  if (!M || ![0.5, 1, 2].includes(Number(speed))) return;
  M.speed = Number(speed); save(); changed();
}
export const livePresentationPending = () => !M?.experimental && !!(presentation.live3d?.finishing||presentation.live3d?.halfPending);
export const livePlaybackPaused = () => livePresentationPending() ? presentation.live3d.paused : M?.pause;
export function pauseLive(reason = 'manual') {
  if(livePresentationPending()){presentation.live3d.setTerminalPaused(true);liveLastFrame=null;changed();return;}
  if (!M || M.finished || M.reason === 'half') return;
  M.pause = true; M.reason = reason; M.lifecycle=reason==='half'?'HALF_TIME':'PAUSED';liveLastFrame = null;
  pauseExperimentalMatch();
  if(!M.experimental)historicalMatchRuntime?.clock.resetLegacyPitchClock();
  save(); changed();
}
export function resumeLive() {
  if(livePresentationPending()){presentation.live3d.setTerminalPaused(false);liveLastFrame=null;changed();return;}
  if (!M || M.finished || M.reason === 'half') return;
  if (!substitutionAllowsResume()) return;
  M.pause = false; M.reason = ''; M.uiOverlay = null; M.injuryFeedback=null;
  resumeExperimentalMatch();
  M.lifecycle=M.secondHalf?'RUNNING_SECOND_HALF':'RUNNING';
  liveLastFrame = null;if(!M.experimental)historicalMatchRuntime?.clock.resetLegacyPitchClock();save(); changed();
}
function substitutionAllowsResume() {
  if (M.requiredSubstitution) resolveUnfillableSubstitution();
  if (M.requiredSubstitution && M.active.includes(M.requiredSubstitution.playerId)) {
    alert('Sakatlanan oyuncu devam edemiyor. Önce oyuncu değişikliği yapın.'); return false;
  }
  if(M.requiredSubstitution&&!M.active.includes(M.requiredSubstitution.playerId))M.requiredSubstitution=null;
  return true;
}
export function liveFrameStep(now) {
  liveFrame = null;
  if (!M || ((M.finished || M.lifecycle==='FINISHED')&&!livePresentationPending()) || livePlaybackPaused()) { liveLastFrame = null; return; }
  if(typeof document!=='undefined'&&document.hidden){pauseLive('background');return;}
  if (waitForLegacyPresentation() || waitForSimulationPresentation()) return;
  // Catch up clock time when Safari throttles frames; presentation retains its own .12s cap.
  const dt = liveLastFrame == null ? 0 : Math.min(2, Math.max(0, (now - liveLastFrame) / 1000));
  liveLastFrame = now;
  const oldMin = M.min, wasPlaybackPaused = livePlaybackPaused(), oldRoster = M.simulationRosterRevision;
  if(M.experimental)advanceExperimentalLiveFrame(dt);
  else if(presentation.live3d?.enabled){presentation.live3d.step(dt,now);}
  else if (!M.finished) advanceLive(dt * MATCH_PLAYBACK_SCALE);
  // A draining half has M.pause=true but its presentation is still running.
  // Re-rendering every frame resets liveLastFrame through ensureLiveLoop, so
  // the following RAF receives dt=0 forever. Render only a state transition.
  if (M.min !== oldMin || livePlaybackPaused() !== wasPlaybackPaused || M.simulationRosterRevision !== oldRoster) changed();
  else if (livePitchNeedsPaint(now)) { paintLivePitch(); liveLastPaint = now; }
  if (M && !livePlaybackPaused() && (!M.finished||livePresentationPending()) && liveFrame === null)
    liveFrame = requestAnimationFrame(liveFrameStep);
}
function waitForLegacyPresentation() {
  if (M.experimental || !presentation.legacyLoading) return false;
  liveLastFrame = null; liveFrame = requestAnimationFrame(liveFrameStep);
  return true;
}
function waitForSimulationPresentation() {
  const scene = presentation.simulation3d;
  if (!M.experimental || !scene || !(scene.replaying || scene.blocksLive?.())) return false;
  liveLastFrame = null; liveFrame = requestAnimationFrame(liveFrameStep);
  return true;
}

function livePitchNeedsPaint(now) { return M.experimental || now - liveLastPaint >= 45; }
function advanceExperimentalLiveFrame(seconds) {
  const frame = prepareExperimentalFrame(seconds);
  const view = advanceExperimentalSimulation(frame.seconds, { maxSteps: frame.maxSteps });
  recordExperimentalFrame(frame, view?.steps ?? 0);
  projectExperimentalPlayback(view);
  stopCheck();
}
export function ensureLiveLoop() {
  if (typeof requestAnimationFrame !== 'function' || !M || livePlaybackPaused() || ((M.finished || M.lifecycle==='FINISHED')&&!livePresentationPending()) || liveFrame !== null) return;
  liveLastFrame = null;
  liveFrame = requestAnimationFrame(liveFrameStep);
}
// the match pauses while the page is hidden and is drawn again when it comes back (main.js installs it)
export function installBackgroundPause(){
  if(typeof document==='undefined'||typeof document.addEventListener!=='function')return;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&M&&!livePlaybackPaused()&&(!M.finished||livePresentationPending())){pauseLive('background');}
    else if(!document.hidden&&M&&M.reason==='background')changed();
  });
}
export function finalizeMatch(){
  if(!M||M.lifecycle==='FINISHED'||M.lifecycle==='FINISHING')return false;
  M.lifecycle='FINISHING';M.matchElapsedSeconds=5400;M.min=90;M.pause=true;M.reason='end';
  if(legacyPresentationEnabled())presentation.live3d.beginFinish();
  else {
   if(liveFrame!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(liveFrame);
   liveFrame=null;liveLastFrame=null;
   if(!M.experimental)historicalMatchRuntime?.clock.clearLegacyPitch();
  }
  M.finished=true;M.lifecycle='FINISHED';
  M.events.push({type:'end',minute:90,second:5400,gameSecond:5400,text:"🏁 90' Son düdük.",homeGoals:M.hg,awayGoals:M.ag});
  M.story.push("🏁 90' Son düdük.");save();return true;
}
function legacyPresentationEnabled() { return !M.experimental && presentation.live3d?.enabled; }
export function matchSyncDebug(){
  if(!M)return null;
  const last=M.events?.at(-1),legacy=M.experimental?{}:historicalMatchRuntime?.clock.legacyPitchDebug() ?? {};
  const goals=M.events?.filter(e=>e.type==='goal')||[];
  const scoreFromGoals=[goals.filter(e=>e.side===0).length,goals.filter(e=>e.side===1).length];
  return {matchState:M.lifecycle,matchElapsedSeconds:matchSecond(),displayClock:matchClock(),
    lastProcessedEvent:last?.gameSecond??null,nextEvent:legacy.nextEvent??null,score:[M.hg,M.ag],
    scoreFromGoals,animationEventId:legacy.animationEventId??null,playbackSpeed:M.speed,
    invariant:matchClock()===clockFromSeconds(matchSecond())&&(!last||last.gameSecond<=matchSecond())&&
      M.hg===scoreFromGoals[0]&&M.ag===scoreFromGoals[1]};
}
export function halfTimeAdvice() {
  const own=userSide(),rival=1-own,ours=M.stats.xg[own],theirs=M.stats.xg[rival];
  const low=userSquad().filter(p=>M.active.includes(p.id)).sort((a,b)=>a.fitness-b.fitness)[0];
  if(low?.fitness<75)return `${low.name} fitness %${Math.round(low.fitness)}. İkinci yarıda temposunu izleyin.`;
  if(theirs>ours+.2)return `Rakibin xG'si ${theirs.toFixed(2)}, bizimki ${ours.toFixed(2)}. Tehlikeli bölgelere daha sık giriyorlar.`;
  if(ours>theirs+.2)return `${M.shots[own]} şut ve ${ours.toFixed(2)} xG ürettik; rakip ${M.shots[rival]} şutta kaldı.`;
  const passes=M.stats.passes[own],accuracy=passes?Math.round(100*M.stats.completedPasses[own]/passes):0;
  return `İlk yarı ${passes} pas yaptık; pas isabeti %${accuracy}. Skor ${M.hg}–${M.ag}.`;
}
