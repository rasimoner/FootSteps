/* FootSteps: shared match state, match events and the in-match panel. (Saves: save.js.) */
import { R, newMatchSalt } from '../random.js';
import { M, S, setMatch } from '../state.js';
import { presentation } from '../presentation/registry.js';
import { runHooks } from '../hooks.js';
import { ensureLiveState, livePresentationPending, matchSecond, resetLiveFrame } from './live-match.js';
import { opponentLineup } from '../league/opponents-v731.js';
import { currentPitchState, enqueuePitchEvent, eventPoint, nearestMarker } from './pitch-v73.js';
import { attackDirection, startPitchRestart } from './pitch-v731.js';
import { isKeeper, playerAtMarker } from '../match/match-roster.js';
import { save } from '../save.js';
import { userOpponent, userSquad } from './user-team.js';
import { restoreSimulation } from '../sim/simulation-checkpoint.js';
import { createSimulationPlayback } from '../match/continuous-playback.js';
import { unpackMatchSnapshot } from '../match/match-storage.js';
import { refreshPlaybackFrame } from '../match/playback-frames.js';
import { projectCareerEventStatistics } from '../match/career-statistics.js';
import { syncCareerTeamOrders } from '../match/career-input.js';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';
export const FORM_TR = { W: "G", D: "B", L: "M", G: "G", B: "B", M: "M" };
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
export const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
// V7.8: every match gets its own dice. A career made in the app carries a salt that is drawn anew at
// each kickoff, so a new career's first match (or a fixture replayed from an older save) is a new
// match, not a rerun. Without a salt (automated checks) the seed is the fixture's, as before.
// (the salt itself is drawn by newMatchSalt in random.js, outside the engine)
export function matchSeed() { return 8800 + S.fixture * 97 + (S.matchSalt || 0); }
export function kickoffSeed() { if (S.matchSalt != null) S.matchSalt = newMatchSalt(); return matchSeed(); }
export function restoreActiveMatch() {
  if (M || !S?.activeMatchV71) return;
  setMatch(unpackMatchSnapshot(S.activeMatchV71));
  M.rand = R(M.rngState ?? matchSeed());
  if (M.experimental) restoreExperimentalCheckpoint();
  delete M.uiOverlay;
  ensureMatchState();
  ensureLiveState();
  if (M.experimental) {
    syncCareerTeamOrders(M.simulation, M);
    projectCareerEventStatistics(M, M.simulationPlayback.displaySeconds ?? M.simulation.time);
  }
}
function restoreExperimentalCheckpoint() {
  M.simulation = restoreSimulation(M.simulationCheckpoint);
  delete M.simulationCheckpoint;
  M.simulationPlayback ??= createSimulationPlayback(M.simulation);
  // Drawing frames are derived caches, including those saved before the 3D contract existed.
  refreshPlaybackFrame(M.simulationPlayback, M.simulation);
  M.simulationDisplayFrame = M.simulationPlayback.frame;
}
export function ensureMatchState() {
  if (!M) return;
  M.activeTab ??= "pitch";
  M.events ??= [];
  M.stats ??= {};
  for (const key of ["xg", "corners", "fouls", "passes", "completedPasses", "bigChances", "yellow", "red", "possessionsWon", "tackles"]) M.stats[key] ??= [0, 0];
  // Old saves may include a delayed presentation score; the score is now M.hg/M.ag only.
  delete M.visualScore;
  M.secondHalf ??= M.min>45;
  M.dynamicPositions ??= {};
  M.oppLineup ??= opponentLineup(M.userHome?M.away:M.home);
  M.restart ??= {restartType:null,restartTeam:null,restartPosition:null,restartPhase:'LIVE'};
  M.ballState ??= {position:eventPoint(M.ballOwner,M.ballSide),ownerId:M.ballOwner??null,
    state:M.ballOwner==null?'LOOSE_BALL':'LIVE',target:null,travelType:'ground',travelDuration:0,height:0};
  M.playerStats ??= {};
  M.orderKeys ??= {};
  M.yellowByPlayer ??= {};
  M.sentOff ??= [];
  M.substitutions ??= [];
  M.tacticChanges ??= [];
  M.lifecycle ??= M.finished ? 'FINISHED' : M.reason === 'half' ? 'HALF_TIME' : M.pause ? 'PAUSED' : M.secondHalf ? 'RUNNING_SECOND_HALF' : 'RUNNING';
  M.requiredSubstitution ??= null;
  M.positionSuitability ??= {};
  M.teamInstructions ??= [...(S.plan.teamInstructions || [])];
  M.tempo ??= S.plan.tempo;
  M.line ??= S.plan.line;
  M.approach ??= S.plan.approach;
  M.passingStyle ??= S.plan.passingStyle;
  M.width ??= S.plan.width;
  M.matchRoles ??= {};
  for (const id of M.active) {
    const p = userSquad().find(x => x.id === id);
    if (!p) continue;
    M.playerStats[id] ??= { rating: 6.5, goals: 0, shots: 0, minutes: 0, saves: 0 };
    M.playerStats[id].touches ??= 0;
    for (const field of ["passesAttempted","passesCompleted","keyPasses","dribblesAttempted","dribbles","tacklesAttempted","tackles","runs","distanceKm"])
      M.playerStats[id][field] ??= 0;
    M.matchRoles[id] ??= roleAtSlot(p, M.matchPositions?.[id] || S.positions[id]);
  }
}
export function roleAtSlot(p, slot) {
  if (!slot) return p.pos.split("/")[0];
  const [x, y] = slot;
  if (y > 82) return "GK";
  if (y >= 63) return x < 26 ? "LB" : x > 74 ? "RB" : "CB";
  if (y >= 44) return "CM";
  if (x < 28) return "LW";
  if (x > 72) return "RW";
  return y < 25 ? "ST" : "CAM";
}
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
  if (!M.experimental && typeof enqueuePitchEvent === 'function') enqueuePitchEvent(event);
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
  if(presentation.live3d?.enabled&&!(!livePresentationPending()&&M.finished)){
    const s=currentPitchState(),e=s.controlMotion?.event||s.shotMotion?.event||s.contestMotion?.event||s.looseMotion?.event||s.holdMotion?.event||s.active;
    const text=e&&!['enginePositionGap','presentationSync'].includes(e.type)?presentationEvent(e).text:null;
    if(M.commentaryOpen){const boundary=e?.eventId??s.queue.find(x=>x.eventId!=null)?.eventId;const lines=M.events.filter(x=>x.eventId!=null&&(boundary==null||x.eventId<boundary)).slice(-79).reverse().map(x=>presentationEvent(x).text);return [text||'Sahada oyun sürüyor.',...lines];}
    return [text||(livePresentationPending()?"Son aksiyonların sunumu tamamlanıyor.":"Sahada oyun sürüyor.")];
  }
  if(M.commentaryOpen){const events=M.events.slice();return M.story.slice(-80).reverse().map(text=>{const i=events.findLastIndex(e=>e.text===text);if(i<0)return text;const event=events[i];events.length=i;return presentationEvent(event).text;});}
  const now=matchSecond();
  const recent=M.events.filter(e=>e.gameSecond!=null&&now-e.gameSecond>=0&&now-e.gameSecond<=90).slice(-2).reverse();
  return recent.length?recent.map(e=>presentationEvent(e).text):['Sahada oyun sürüyor.'];
}
function experimentalCommentaryLines() {
  const events = M.events.filter(event => !(event.type === 'pass' && event.cross));
  const now = matchSecond();
  const visible = M.commentaryOpen ? events.slice(-80) : events.filter(event => now - event.gameSecond >= 0 && now - event.gameSecond <= 90).slice(-2);
  return visible.length ? visible.reverse().map(event => event.text) : ['Sahada oyun sürüyor.'];
}
// V7.8: a foul is a real challenge. It is committed by the team without the ball, by the player
// closest to the man on the ball, where the ball is; the fouled team gets the free kick (or plays on
// when it keeps a promising attack: advantage). The card follows the foul: a tactical foul that stops
// an attack, a late foul from behind or a persistent offender is booked; denying a clear goal-scoring
// chance as the last man is a red card. Before, the side, the player and the card were drawn at random,
// anywhere on the pitch, and play carried on.
export function recordMatchFoul() {
  const carrier = M.ballOwner, victimSide = M.ballSide;
  if (carrier == null || (victimSide !== 'user' && victimSide !== 'opp') || M.minuteShot) return;
  if (M.restart && M.restart.restartPhase && M.restart.restartPhase !== 'LIVE') return;
  if (isKeeper(victimSide, carrier)) return;
  const foulSide = victimSide === 'user' ? 'opp' : 'user';
  const ball = M.ballState?.position || eventPoint(carrier, victimSide);
  const near = nearestMarker(foulSide, ball);
  if (!near || near.d > 13 || isKeeper(foulSide, near.id)) return;     // nobody close enough to foul him
  // defenders are careful in their own box: most challenges there are clean
  const ownGoalX = attackDirection(foulSide) > 0 ? 0 : 100;
  const inBox = Math.abs(ball[0] - ownGoalX) < 17 && Math.abs(ball[1] - 50) < 30;
  if (inBox && M.rand() < .82) return;
  const id = near.id, side = foulSide === 'user' ? userSide() : 1 - userSide(), own = foulSide === 'user';
  const booked = (M.yellowByPlayer?.[id] || 0) > 0;
  if (booked && M.rand() < .7) return;                                   // a booked player holds back
  if (own && M.matchRoles[id] === 'GK') return;
  M.stats.fouls[side]++;
  const dir = attackDirection(victimSide), goalX = dir > 0 ? 100 : 0, toGoal = Math.abs(goalX - ball[0]);
  const fouler = eventPoint(id, foulSide);
  const fromBehind = (fouler[0] - ball[0]) * dir < -1;                   // he was beaten and caught the man from behind
  // last man: no other outfield defender between the ball and the goal
  const covering = (foulSide === 'user' ? M.active : M.oppIds).filter(x => x !== id && !isKeeper(foulSide, x))
    .filter(x => (goalX - eventPoint(x, foulSide)[0]) * dir < toGoal - 1).length;
  const clearChance = covering === 0 && toGoal < 28 && Math.abs(ball[1] - 50) < 22 && fromBehind;
  const attacking = toGoal < 40;                                           // stopping an attack in our half
  const victimName = victimSide === 'user' ? (userSquad().find(p => p.id === carrier)?.name || 'Oyuncumuz') : (playerAtMarker(carrier, 'opp')?.name || 'rakip oyuncu');
  const name = own ? (userSquad().find(p => p.id === id)?.name || 'Oyuncumuz') : (playerAtMarker(id, 'opp')?.name || `${side === 0 ? M.home : M.away} oyuncusu`);
  // advantage: the fouled team keeps the ball in the final third and the attack goes on
  const advantage = !clearChance && toGoal < 35 && M.rand() < .35;
  matchEvent('foul', `${M.min}' ${name}, ${victimName} karşısında faul yaptı.${advantage ? ' Hakem avantaj verdi.' : ''}`,
    { side, playerId: own ? id : null, fromId: id, fromSide: foulSide, toId: carrier, toSide: victimSide, fromPos: [...fouler], toPos: [...ball], ballSide: victimSide, advantage, tactical: attacking && fromBehind, lastMan: clearChance });
  const persistent = (M.foulsByPlayer = M.foulsByPlayer || {})[id] = (M.foulsByPlayer[id] || 0) + 1;
  const pYellow = clamp(.08 + (fromBehind ? .1 : 0) + (attacking && fromBehind ? .16 : 0) + (persistent >= 3 ? .25 : 0), .05, .7);
  if (clearChance && M.rand() < .3) recordMatchCard(side, id, true);
  else if (M.rand() < pYellow * (booked ? .4 : 1)) recordMatchCard(side, id, false);
  if (advantage) return;
  if (inBox) {
    matchEvent('penalty', `${M.min}' Penaltı kararı.`, { side: 1 - side, fromId: id, fromSide: foulSide,
      ballSide: victimSide, fromPos: ball, toPos: [attackDirection(victimSide) > 0 ? 89 : 11, 50] });
    M.stats.penalties = M.stats.penalties || [0, 0];
    M.stats.penalties[victimSide === 'user' ? userSide() : 1 - userSide()]++;
    startPitchRestart('PENALTY', victimSide, ball);
  } else startPitchRestart('FREE_KICK', victimSide, ball);
}
export function recordMatchCard(side, id, directRed = false) {
  const own = side === userSide(), p = own ? userSquad().find(x => x.id === id) : null;
  if (own ? !M.active.includes(id) : !M.oppIds.includes(id)) return;
  const name = p?.name || `${side === 0 ? M.home : M.away} oyuncusu`;
  if (!directRed) { M.stats.yellow[side]++; M.yellowByPlayer[id] = (M.yellowByPlayer[id] || 0) + 1; }
  const red = directRed || M.yellowByPlayer[id] >= 2;
  if (p) M.playerStats[id].rating = clamp(M.playerStats[id].rating - (red ? 1 : .25), 1, 10);
  if (red) {
    M.stats.red[side]++;
    if (p) { M.active = M.active.filter(x => x !== id); M.sentOff.push(id); }
    else M.oppIds = M.oppIds.filter(x => x !== id);
    matchEvent('red', `🟥 ${M.min}' ${name}, ${directRed ? 'doğrudan' : 'ikinci sarıdan'} kırmızı kart gördü.`, { side, playerId: id });
  } else matchEvent('yellow', `🟨 ${M.min}' ${name} sarı kart gördü.`, { side, playerId: id });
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
export function tacticalEffects() {
  const players = userSquad().filter(p => M.active.includes(p.id));
  let control = 1, attack = 1, defence = 1, fatigue = 1, frequency = 1, passing = 0, passDistance = 0;
  if (M.mentality === "Cesur") { attack += .09; defence -= .07; frequency += .09; passing -= .015; }
  if (M.mentality === "Temkinli") { attack -= .08; defence += .07; frequency -= .09; passing += .018; }
  if (M.press === "Yüksek") { control += .065; fatigue += .27; defence -= .018; }
  if (M.press === "Düşük") { control -= .025; fatigue -= .12; defence += .02; }
  if (M.tempo === "Yüksek") { frequency += .2; fatigue += .15; passing -= .04; }
  if (M.tempo === "Düşük") { frequency -= .15; fatigue -= .08; passing += .04; }
  if (M.line === "Önde") { control += .035; defence -= userOpponent()[8] >= 78 ? .10 : .05; }
  if (M.line === "Geride") { defence += .05; control -= .045; }
  if (M.approach === "Kanatlar") { attack += .025; passing -= .015; }
  if (M.approach === "Merkez") { control += .025; passing += .02; }
  if (M.approach === "Kontra") { attack += userOpponent()[2] === "high" ? .08 : .02; control -= .035; }
  if (M.passingStyle === "Kısa") { control += .025; passing += .025; passDistance -= .28; frequency -= .035; }
  if (M.passingStyle === "Direkt") { attack += .025; passing -= .035; passDistance += .34; frequency += .04; }
  if (M.width === "Dar") { control += .018; defence += .012; attack -= .008; }
  if (M.width === "Geniş") { attack += .018; defence -= .012; passing -= .008; }
  if (M.teamInstructions.includes("compact")) { defence += .035; attack -= .02; }
  if (M.teamInstructions.includes("patience")) { control += .03; passing += .03; frequency -= .1; }
  if (M.teamInstructions.includes("quick")) { frequency += .12; passing -= .025; fatigue += .08; }
  for (const p of players) {
    switch (orderKey(p)) {
      case "creator": control += .013; passing += .012; break;
      case "riskPass": attack += .02; passing -= .012; break;
      case "free": attack += .018; defence -= .008; break;
      case "press": control += .008; break;
      case "stay": defence += .016; attack -= .006; break;
      case "step": control += .012; defence -= .008; break;
      case "overlap": attack += .017; defence -= .011; break;
      case "shortGK": passing += .025; control += .015; break;
      case "longGK": frequency += .07; passing -= .025; break;
      case "sweeper": defence += M.line === "Önde" ? .025 : .005; break;
    }
  }
  if(players.length){
    const readiness=players.reduce((sum,p)=>sum+
      (finite(p.morale,70)-70)*.00035+(finite(p.confidence,50)-50)*.00045+
      (finite(p.motivation,50)-50)*.0004-(finite(p.pressure,50)-50)*.00035,0)/players.length;
    const modifier=clamp(readiness,-.035,.035);
    control+=modifier;attack+=modifier;defence+=modifier;passing+=modifier*.45;
  }
  return { control, attack, defence, fatigue, frequency, passing, passDistance };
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
