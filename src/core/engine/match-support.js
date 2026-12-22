/* FootSteps: shared match state, match events and the in-match panel. (Saves: save.js.) */
import { M, S } from '../state.js';
import { presentation } from '../presentation/registry.js';
import { runHooks } from '../hooks.js';
import { livePresentationPending, matchSecond, resetLiveFrame } from './live-match.js';
import { historicalMatchRuntime } from './historical-match-runtime.js';
import { playerAtMarker } from '../match/match-roster.js';
import { save } from '../save.js';
import { userSquad } from './user-team.js';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';
export const FORM_TR = { W: "G", D: "B", L: "M", G: "G", B: "B", M: "M" };
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
export const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
export function userSide() { return M.userHome ? 0 : 1; }
export function matchEvent(type, text, data = {}) {
  runHooks('matchEvent', type, text, data); // observers (tests, tools) see every event as it is made
  if (!M || M.finished || M.lifecycle === 'FINISHING' || M.lifecycle === 'FINISHED') return null;
  const gameSecond=Math.floor(matchSecond()),minute=Math.floor(gameSecond/60);
  if(type==='goal'){
    if(data.side===0)M.hg++;else if(data.side===1)M.ag++;else throw new Error('GOAL event requires a valid scoring side');
  }
  const event = { ...data,type,eventId:(M.nextEventId=(M.nextEventId||0)+1),minute,second:gameSecond,gameSecond,
    text,homeGoals:M.hg,awayGoals:M.ag };
  M.events.push(event);
  if (M.minuteEvents && ['kickoff','pass','interception','run','dribble','ballCarry','offBallRun','counterAttack','press','tackle','cross','shot','save','block','post','wide','goal','throwIn','goalKick','corner','ballOut','restartPosition','restartPlayers','restartWait','firstTouch','looseBall','recovery','foul','freeKick','penalty','offside'].includes(type)) M.minuteEvents.push(event);
  M.story.push(text);
  if (!M.experimental) historicalMatchRuntime?.events.enqueueLegacyMatchEvent(event);
  return event;
}
// Read-only actor classification. Generic engine blocks can be keeper contacts.
export function shotInterventionActor(e){
 if(!e||!['block','save'].includes(e.type))return {kind:'unknown',id:null,side:null};
 const id=e.toId,side=e.toSide,player=id==null||!['user','opp'].includes(side)?null:playerAtMarker(id,side);
 const role=side==='user'?M?.matchRoles?.[id]:player?.position;
 return {kind:player&&role?(role==='GK'?'keeper':'field'):'unknown',id,side,name:player?.name||null,role:role||null};
}
// V7.8: commentary variety. The sentence is picked from the event's own number (no dice), so the same
// match always reads the same, but a match no longer repeats one sentence per event type.
export function lineVariant(seed, lines) { return lines[((Math.imul((seed | 0) + 7, 2654435761) >>> 0) >>> 3) % lines.length]; }   // (unsigned shift: a negative index read "undefined")
export function presentationEvent(e){
 if(!e || e.simulationDetails)return e;
 if(['press','tackle','interception'].includes(e.type)){
  const id=e.type==='interception'?e.toId:e.defenderId,side=e.type==='tackle'?(e.fromSide==='user'?'opp':e.fromSide==='opp'?'user':null):e.toSide;
  const player=id==null||!['user','opp'].includes(side)?null:playerAtMarker(id,side),role=side==='user'?M?.matchRoles?.[id]:player?.position;
  const actor={id,side,name:player?.name||null,role:role||null,kind:player&&role?(role==='GK'?'keeper':'field'):'unknown'};
  const name=player?(role==='GK'?'Kaleci ':'')+player.name:'Oyuncu',k=e.eventId??0;
  const action=e.type==='press'?lineVariant(k,[' topa baskıya çıktı.',' rakibinin üstüne gitti.',' pres yaptı.',' adamını sıkıştırdı.'])
   :e.type==='interception'?lineVariant(k,[' topu kazandı.',' pası kesti.',' araya girip topu aldı.'])
   :e.success?lineVariant(k,[' topu kazandı.',' temiz bir müdahaleyle topu aldı.',' topu kaptı.']):lineVariant(k,[' müdahaleyi kaçırdı.',' geçildi.',' topa yetişemedi.']);
  return {...e,text:(e.minute??M.min)+'’ '+name+action,presentationActor:actor};
 }
 if(e.type==='chance'&&e.outcome==='block'){
  const result=M.events.find(x=>x.type==='block'&&x.gameSecond===e.gameSecond&&x.side===e.side);
  const actor=shotInterventionActor(result);
  return {...e,text:(e.minute??M.min)+'’ Şutun sonucu: '+(actor.kind==='keeper'?'kaleci müdahalesi':actor.kind==='field'?'oyuncu bloğu':'engellendi')+'.'};
 }
 if(e.type!=='block'&&!(e.type==='save'&&e.saveType==='DEFLECT_CORNER'))return e;
 const actor=shotInterventionActor(e),corner=e.saveType==='DEFLECT_CORNER'||M.events.some(x=>x.gameSecond===e.gameSecond&&x.restartType==='CORNER');
 const text=actor.kind==='keeper'?(actor.name||'Kaleci')+(corner?' şutu çelerek kornere gönderdi.':' şutu çeldi.'):actor.kind==='field'?(actor.name||'Oyuncu')+' şutu engelledi.':'Şut engellendi.';
 return {...e,text:(e.minute??M.min)+'’ '+text,presentationActor:actor,presentationLabel:actor.kind==='keeper'?'KURTARIŞ':actor.kind==='field'?'BLOK':'MÜDAHALE'};
}
export function liveCommentaryLines(){
  if (M.experimental && usesCareerGameplayRules(M.simulation)) return experimentalCommentaryLines();
  return historicalMatchRuntime?.events.legacyLiveCommentaryLines() ?? archivedCommentaryLines();
}
export function archivedCommentaryLines() {
  if (M.commentaryOpen) {
    const events = M.events.slice();
    return M.story.slice(-80).reverse().map(text => {
      const index = events.findLastIndex(event => event.text === text);
      if (index < 0) return text;
      const event = events[index]; events.length = index;
      return presentationEvent(event).text;
    });
  }
  const now = matchSecond();
  const recent = M.events.filter(event => event.gameSecond != null && now - event.gameSecond >= 0 && now - event.gameSecond <= 90).slice(-2).reverse();
  return recent.length ? recent.map(event => presentationEvent(event).text) : ['Sahada oyun sürüyor.'];
}
function experimentalCommentaryLines() {
  const events = M.events.filter(event => !(event.type === 'pass' && event.cross));
  const now = matchSecond();
  const visible = M.commentaryOpen ? events.slice(-80) : events.filter(event => now - event.gameSecond >= 0 && now - event.gameSecond <= 90).slice(-2);
  return visible.length ? visible.reverse().map(event => event.text) : ['Sahada oyun sürüyor.'];
}
export function matchSummary(match = M) {
  const side = match.userHome ? 0 : 1;
  // Keep replayable chains around chances without multiplying every routine pass across 34 saved rounds.
  const replayEvents = match.events.filter((event, index, all) => event.type !== 'pass' ||
    replayPassNearChance(all, index, match.experimental && usesCareerGameplayRules(match.simulation)));
  return {
    home: match.home, away: match.away, hg: match.hg, ag: match.ag, userHome: match.userHome,
    ...(match.experimental ? { engine: 'continuous', timeModel: match.simulation.clock.model,
      durationSeconds: match.simulation.clock.durationSeconds } : {}),
    week: S.week, fixture: S.fixture, shots: [...match.shots], onTarget: [...match.ont],
    stats: structuredClone(match.stats), events: structuredClone(replayEvents), highlights: structuredClone(match.events.filter(e => ['goal','chance','save','red','injury'].includes(e.type))),
    players: Object.entries(match.playerStats).map(([id, stats]) => ({ id: +id, name: userSquad().find(p => p.id === +id)?.name || 'Oyuncu', ...stats })),
    substitutions: structuredClone(match.substitutions), tactics: structuredClone(match.tacticChanges),
    press: match.press, tempo: match.tempo, mentality: match.mentality,
    userGoals: side === 0 ? match.hg : match.ag, opponentGoals: side === 0 ? match.ag : match.hg
  };
}
function replayPassNearChance(events, index, experimental) {
  let count = 0;
  for (let cursor = index + 1; cursor < events.length && count < 3; cursor++) {
    const next = events[cursor];
    if (experimental && ['offBallRun', 'cross', 'keeperDistribution', 'aerialContact', 'block', 'offside'].includes(next.type)) continue;
    if (['shot', 'goal', 'chance'].includes(next.type)) return true;
    count++;
  }
  return false;
}
const CAREER_ORDER_ALIASES = {
  'Ceza sahasında kal': 'box',
  'Merkeze yaklaş ve oyunu kur': 'creator',
  'Daha ileri çık': 'step',
  'Pozisyonunu kor': 'stay',
};
export function orderKey(p, role) {
  if (M.orderKeys[p.id]) return M.orderKeys[p.id];
  const label = M.playerOrders[p.id] || S.instructions[p.id] || "Dengeli";
  if (M.experimental && Object.hasOwn(CAREER_ORDER_ALIASES, label)) return CAREER_ORDER_ALIASES[label];
  return matchOrderOptions(p, role ?? M.matchRoles[p.id] ?? p.pos.split("/")[0]).find(x => x.label === label)?.key || "balanced";
}
export function matchPossession() {
  const total = M.userPossTicks + M.oppPossTicks;
  const user = total ? Math.round(M.userPossTicks * 100 / total) : 50;
  return M.userHome ? [user, 100 - user] : [100 - user, user];
}
export function beginMatchOverlay() { if (M && !M.finished) { if(livePresentationPending())presentation.live3d.setTerminalPaused(true);else{M.pause = true; M.reason ||= 'manual';} resetLiveFrame(); save(); } }
export function matchOrderOptions(p,role){
 const items={balanced:["Dengeli","Mevcut rolünü koru."],runBehind:["Savunma arkasına koş","Hızına göre boşluğa koş; yorgunluk artar."],holdUp:["Topu sakla","Fiziğinle pas bağlantısını koru."],box:["Ceza sahasında kal","Bitiriş pozisyonlarını daha sık ara."],shoot:["Daha fazla şut","Şut tercihini artır."],press:["Presi artır","Top kazanma isteği ve yorgunluk artar."],creator:["Merkeze yaklaş","Pas bağlantılarını güçlendir."],riskPass:["Daha riskli pas","Fırsat kalitesini artır; pas kaybı riski yükselir."],free:["Serbest rol","Hatlar arasında boşluk ara."],wide:["Geniş oyna","Kanatta bire bir ara."],inside:["İçe kat et","Bitiriş bölgesine yaklaş."],overlap:["Bindirme yap","Hücuma destek ver; arkanda alan bırakabilirsin."],stay:["Geride kal","Savunma güvenliğini koru."],step:["Öne çık","Rakibi erken karşıla."],shortGK:["Kısa kullan","Pasla çıkışı artır."],longGK:["Uzun kullan","Hızlı hücuma çık; pas isabeti azalabilir."],sweeper:["Süpürücü kaleci","Öndeki savunmanın arkasını kapat."]};
 const keys=matchInstructionKeys(role);
 return ['balanced',...keys].map(key=>({key,label:items[key][0],desc:items[key][1]}));
}

function matchInstructionKeys(role) {
 const wing=['wide','inside','runBehind','press'], fullback=['overlap','stay','press'];
 const keys={GK:['shortGK','longGK','sweeper'],ST:['runBehind','holdUp','shoot','press'],CAM:['creator','riskPass','free','shoot'],CM:['creator','riskPass','stay','press'],LW:wing,RW:wing,LB:fullback,RB:fullback}[role]||['stay','step','press'];
 if(M?.experimental&&role==='ST')keys.push('box');
 if(M?.experimental&&['CM','CAM'].includes(role))keys.push('step');
 return keys;
}
