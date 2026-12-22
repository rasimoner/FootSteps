// Historical event queue and narration. V2 receives its own real simulation events.
import { M } from '../state.js';
import { presentation } from './registry.js';
import { currentPitchState, enqueuePitchEvent } from '../engine/pitch-v73.js';
import { archivedCommentaryLines, presentationEvent } from '../engine/match-support.js';
import { livePresentationPending } from '../engine/live-match.js';

export function enqueueLegacyMatchEvent(event) { enqueuePitchEvent(event); }

export function legacyLiveCommentaryLines() {
  if(presentation.live3d?.enabled&&!(!livePresentationPending()&&M.finished)) return legacyClockCommentary();
  return archivedCommentaryLines();
}
function legacyClockCommentary(){
    const s=currentPitchState(),e=legacyCurrentEvent(s);
    const text=e&&!['enginePositionGap','presentationSync'].includes(e.type)?presentationEvent(e).text:null;
    if(M.commentaryOpen){const boundary=e?.eventId??s.queue.find(x=>x.eventId!=null)?.eventId;const lines=M.events.filter(x=>x.eventId!=null&&(boundary==null||x.eventId<boundary)).slice(-79).reverse().map(x=>presentationEvent(x).text);return [text||'Sahada oyun sürüyor.',...lines];}
    return [text||(livePresentationPending()?"Son aksiyonların sunumu tamamlanıyor.":"Sahada oyun sürüyor.")];
}
function legacyCurrentEvent(state) {
  const motions=[state.controlMotion,state.shotMotion,state.contestMotion,state.looseMotion,state.holdMotion];
  return motions.find(motion=>motion?.event)?.event || state.active;
}
