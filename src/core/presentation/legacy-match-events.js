// Historical event queue and narration. V2 receives its own real simulation events.
import { M } from '../state.js';
import { presentation } from './registry.js';
import { currentPitchState, enqueuePitchEvent } from '../engine/pitch-v73.js';
import { presentationEvent } from '../engine/match-support.js';
import { livePresentationPending, matchSecond } from '../engine/live-match.js';

export function enqueueLegacyMatchEvent(event) { enqueuePitchEvent(event); }

export function legacyLiveCommentaryLines() {
  if(presentation.live3d?.enabled&&!(!livePresentationPending()&&M.finished)) return legacyClockCommentary();
  if(M.commentaryOpen) return legacyStoryCommentary();
  const now=matchSecond();
  const recent=M.events.filter(e=>e.gameSecond!=null&&now-e.gameSecond>=0&&now-e.gameSecond<=90).slice(-2).reverse();
  return recent.length?recent.map(e=>presentationEvent(e).text):['Sahada oyun sürüyor.'];
}
function legacyClockCommentary(){
    const s=currentPitchState(),e=legacyCurrentEvent(s);
    const text=e&&!['enginePositionGap','presentationSync'].includes(e.type)?presentationEvent(e).text:null;
    if(M.commentaryOpen){const boundary=e?.eventId??s.queue.find(x=>x.eventId!=null)?.eventId;const lines=M.events.filter(x=>x.eventId!=null&&(boundary==null||x.eventId<boundary)).slice(-79).reverse().map(x=>presentationEvent(x).text);return [text||'Sahada oyun sürüyor.',...lines];}
    return [text||(livePresentationPending()?"Son aksiyonların sunumu tamamlanıyor.":"Sahada oyun sürüyor.")];
}
function legacyStoryCommentary(){
  const events=M.events.slice();
  return M.story.slice(-80).reverse().map(text=>{
    const i=events.findLastIndex(e=>e.text===text);
    if(i<0)return text;
    const event=events[i];events.length=i;
    return presentationEvent(event).text;
  });
}
function legacyCurrentEvent(state) {
  const motions=[state.controlMotion,state.shotMotion,state.contestMotion,state.looseMotion,state.holdMotion];
  return motions.find(motion=>motion?.event)?.event || state.active;
}
